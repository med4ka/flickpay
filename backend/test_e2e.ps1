# test_e2e.ps1 - end-to-end check of B1..B5 against the live Fiber trio and PostgreSQL.
#
# Usage:
#   powershell -File test_e2e.ps1
#   powershell -File test_e2e.ps1 -ApiBase http://127.0.0.1:8099
#
# Assumes the API is already running (`go run ./cmd/api`), PostgreSQL is up, and
# Fiber nodes are reachable on 8300 (vault) and 8301 (invoicing peer).
#
# The top-up check pays the vault node's invoice from the invoicing peer, so the
# peer needs capacity toward the vault node. With fiber-forge `trio`, run:
#   fiber-forge channel open trio hume cantor 200

param(
    [string]$ApiBase = "http://127.0.0.1:8099",
    [string]$NodeBase = "http://127.0.0.1:8300",
    [string]$InvoicerBase = "http://127.0.0.1:8301",
    [string]$DatabaseUrl = "postgres://postgres:postgres@localhost:5432/flickpay?sslmode=disable",
    [string]$Psql = "C:\Program Files\PostgreSQL\17\bin\psql.exe"
)

$ErrorActionPreference = "Stop"
$script:Tmp = Join-Path $env:TEMP ("flickpay-e2e-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $script:Tmp | Out-Null
$script:Failures = 0
$script:Passes = 0

function Write-Body([string]$name, $obj) {
    $path = Join-Path $script:Tmp $name
    [IO.File]::WriteAllText($path, ($obj | ConvertTo-Json -Depth 8 -Compress), [Text.UTF8Encoding]::new($false))
    return $path
}

# Invoke-Curl returns @{ Status = <http code>; Body = <string> } and never throws
# on a non-2xx, because the error paths are part of what this script checks.
function Invoke-Curl([string]$Method, [string]$Url, [string]$BodyFile, [string[]]$Headers = @()) {
    $curlArgs = @("-s", "--noproxy", "*", "-X", $Method, $Url, "-w", "`nHTTP:%{http_code}", "--max-time", "30")
    foreach ($h in $Headers) { $curlArgs += @("-H", $h) }
    if ($BodyFile) { $curlArgs += @("-H", "Content-Type: application/json", "--data-binary", "@$BodyFile") }

    $raw = & curl.exe @curlArgs
    if ($LASTEXITCODE -ne 0) { throw "curl failed ($LASTEXITCODE) for $Method $Url" }

    $lines = @($raw)
    $statusLine = $lines[-1]
    $body = ($lines[0..($lines.Count - 2)] -join "`n")
    if ($statusLine -notmatch '^HTTP:(\d+)$') { throw "unexpected curl output: $statusLine" }
    return @{ Status = [int]$Matches[1]; Body = $body }
}

function Check([string]$Name, [bool]$Condition, [string]$Detail = "") {
    if ($Condition) {
        $script:Passes++
        Write-Host ("  PASS  " + $Name)
    } else {
        $script:Failures++
        Write-Host ("  FAIL  " + $Name + $(if ($Detail) { "  -> $Detail" } else { "" })) -ForegroundColor Red
    }
}

function From-Json([string]$Text) { return $Text | ConvertFrom-Json }

function Section([string]$Title) {
    Write-Host ""
    Write-Host ("== " + $Title) -ForegroundColor Cyan
}

$ckbAddress = "ckt1q_e2e_" + [guid]::NewGuid().ToString("N")
$apiKey = $null
$cardID = $null

Write-Host "FlickPay E2E (B1..B6)"
Write-Host ("  api       " + $ApiBase)
Write-Host ("  node      " + $NodeBase)
Write-Host ("  invoicer  " + $InvoicerBase)
Write-Host ("  address   " + $ckbAddress)

try {
    Section "B1 - health"
    $r = Invoke-Curl GET "$ApiBase/api/health"
    Check "GET /api/health -> 200" ($r.Status -eq 200) $r.Body
    $info = From-Json $r.Body
    Check "node_info has version" ([bool]$info.result.version) $r.Body
    Check "node_info has pubkey" ([bool]$info.result.pubkey) $r.Body

    Section "B5 - node health with channels"
    $r = Invoke-Curl GET "$ApiBase/api/health/node"
    Check "GET /api/health/node -> 200" ($r.Status -eq 200) $r.Body
    $health = From-Json $r.Body
    Check "status OK" ($health.status -eq "OK") $r.Body
    Check "version reported" ([bool]$health.version) $r.Body
    Check "channel listed" ($health.channel_count -ge 1) ("channel_count=" + $health.channel_count)
    Check "local balance decoded" ($health.total_local_balance -gt 0) ("total_local=" + $health.total_local_balance)
    if ($health.channel_count -ge 1) {
        $ch = $health.channels[0]
        Check "channel has peer pubkey" ([bool]$ch.peer_pubkey) ($ch | ConvertTo-Json -Compress)
        Check "channel capacity = local + remote" ([math]::Abs(($ch.local_balance + $ch.remote_balance) - $ch.capacity) -lt 0.000001) ($ch | ConvertTo-Json -Compress)
    }

    Section "B4 - create card"
    $body = Write-Body "create.json" @{ ckb_address = $ckbAddress; label = "e2e"; spend_cap = 2; expires_in_hours = 2 }
    $r = Invoke-Curl POST "$ApiBase/api/cards" $body
    Check "POST /api/cards -> 201" ($r.Status -eq 201) $r.Body
    $created = From-Json $r.Body
    $cardID = $created.card_id
    $apiKey = $created.api_key
    Check "card_id is set" ([bool]$cardID) $r.Body
    Check "api_key starts with flk_live_" ($apiKey -like "flk_live_*") $apiKey
    Check "api_key is 73 chars" ($apiKey.Length -eq 73) ("length=" + $apiKey.Length)

    Section "B4 - list cards"
    $r = Invoke-Curl GET "$ApiBase/api/cards?ckb_address=$ckbAddress"
    Check "GET /api/cards -> 200" ($r.Status -eq 200) $r.Body
    $list = From-Json $r.Body
    Check "one card listed" (@($list.cards).Count -eq 1) $r.Body
    Check "remaining = 2" ($list.cards[0].remaining -eq 2) ("remaining=" + $list.cards[0].remaining)
    Check "no api_key_hash leaked" ($r.Body -notmatch "api_key_hash") $r.Body
    Check "status ACTIVE" ($list.cards[0].status -eq "ACTIVE") $r.Body

    Section "B6 - dApp pairing"
    $body = Write-Body "pair.json" @{ card_id = $cardID; pairing_uri = "https://e2e.example.xyz?cap=2" }
    $r = Invoke-Curl POST "$ApiBase/api/connect/pair" $body
    Check "POST /api/connect/pair -> 201" ($r.Status -eq 201) $r.Body
    $pair = From-Json $r.Body
    Check "pairing domain parsed from the URI" ($pair.domain -eq "e2e.example.xyz") $r.Body
    Check "pairing status CONNECTED" ($pair.status -eq "CONNECTED") $r.Body

    $r = Invoke-Curl GET "$ApiBase/api/connect?ckb_address=$ckbAddress"
    Check "GET /api/connect -> 200" ($r.Status -eq 200) $r.Body
    $pairs = From-Json $r.Body
    Check "one pairing listed" (@($pairs.pairs).Count -eq 1) $r.Body

    $r = Invoke-Curl GET "$ApiBase/api/connect"
    Check "GET /api/connect without address -> 400" ($r.Status -eq 400) $r.Body

    Section "B5 - RUSD top-up (Plan B)"
    $body = Write-Body "topup.json" @{ ckb_address = $ckbAddress; amount = 1 }
    $r = Invoke-Curl POST "$ApiBase/api/topup/rusd" $body
    Check "POST /api/topup/rusd -> 201" ($r.Status -eq 201) $r.Body
    $topup = From-Json $r.Body
    Check "invoice_string is a Fiber address" ($topup.invoice_string -like "fibd1*") $topup.invoice_string
    $probe = Write-Body "probe.json" @{ jsonrpc = "2.0"; method = "parse_invoice"; params = @(@{ invoice = $topup.invoice_string }); id = 1 }
    $p = Invoke-Curl POST $NodeBase $probe
    $probeBody = From-Json $p.Body
    Check "node parses top-up invoice" ([bool]$probeBody.result.invoice.currency) $p.Body
    Check "top-up invoice amount = 1" ($probeBody.result.invoice.amount -eq "0x5f5e100") $p.Body

    $body = Write-Body "topup-bad.json" @{ amount = 1 }
    $r = Invoke-Curl POST "$ApiBase/api/topup/rusd" $body
    Check "POST /api/topup/rusd without address -> 400" ($r.Status -eq 400) $r.Body
    Check "error envelope present" ((From-Json $r.Body).error.code -eq "INVALID_REQUEST") $r.Body

    Section "B5 - top-up settlement credits the vault"
    $pay = Write-Body "pay.json" @{
        jsonrpc = "2.0"
        method  = "send_payment"
        params  = @(@{ invoice = $topup.invoice_string })
        id      = 1
    }
    $p = Invoke-Curl POST $InvoicerBase $pay
    $payBody = From-Json $p.Body
    Check "peer paid the top-up invoice" ($payBody.result.status -eq "Created") $p.Body

    $credited = $false
    $balance = 0
    for ($i = 0; $i -lt 30; $i++) {
        Start-Sleep -Seconds 1
        $v = Invoke-Curl GET "$ApiBase/api/vault?ckb_address=$ckbAddress"
        $vaultBody = From-Json $v.Body
        $balance = $vaultBody.vault_rusd_balance
        if ($balance -ge 1) { $credited = $true; break }
    }
    Check "vault credited after the invoice was paid" $credited ("balance=" + $balance)
    Check "vault balance = 1" ($balance -eq 1) ("balance=" + $balance)

    $r = Invoke-Curl GET "$ApiBase/api/vault?ckb_address=$ckbAddress"
    $vaultLedger = From-Json $r.Body
    Check "vault ledger shows the top-up credit" (@($vaultLedger.ledger | Where-Object { $_.direction -eq "TOPUP_RUSD" }).Count -ge 1) $r.Body
    Check "top-up is a positive ledger row" (@($vaultLedger.ledger | Where-Object { $_.direction -eq "TOPUP_RUSD" -and $_.amount -eq 1 }).Count -ge 1) $r.Body

    $r = Invoke-Curl GET "$ApiBase/api/topups?ckb_address=$ckbAddress"
    Check "GET /api/topups -> 200" ($r.Status -eq 200) $r.Body
    $history = From-Json $r.Body
    Check "top-up stored as PAID" ($history.topups[0].status -eq "PAID") $r.Body
    Check "top-up carries a paid_at timestamp" ([bool]$history.topups[0].paid_at) $r.Body

    $r = Invoke-Curl GET "$ApiBase/api/topup/status?payment_hash=$($topup.payment_hash)"
    Check "GET /api/topup/status -> 200" ($r.Status -eq 200) $r.Body
    Check "status by hash reports PAID" ((From-Json $r.Body).status -eq "PAID") $r.Body

    Section "B5 - BTC Lightning (CCH)"
    $body = Write-Body "ln.json" @{ ckb_address = $ckbAddress; amount = 1 }
    $r = Invoke-Curl POST "$ApiBase/api/topup/lightning" $body
    Check "POST /api/topup/lightning -> 501 on devnet" ($r.Status -eq 501) $r.Body
    $ln = From-Json $r.Body
    Check "code CCH_NOT_AVAILABLE" ($ln.error.code -eq "CCH_NOT_AVAILABLE") $r.Body
    Check "message mentions CCH" ($ln.error.message -match "(?i)cch") $r.Body

    Section "B3 - charge with issued token"
    $mint = Write-Body "mint.json" @{
        jsonrpc = "2.0"
        method  = "new_invoice"
        params  = @(@{ amount = "0x5f5e100"; description = "e2e-charge"; currency = "Fibd" })
        id      = 1
    }
    $m = Invoke-Curl POST $InvoicerBase $mint
    $minted = From-Json $m.Body
    $invoice = $minted.result.invoice_address
    Check "peer minted invoice" ([bool]$invoice) $m.Body

    $body = Write-Body "charge.json" @{ invoice = $invoice }
    $r = Invoke-Curl POST "$ApiBase/api/v1/charge" $body @("Authorization: Bearer $apiKey")
    Check "POST /api/v1/charge -> 200" ($r.Status -eq 200) $r.Body
    $charge = From-Json $r.Body
    Check "charge SETTLED" ($charge.status -eq "SETTLED") $r.Body
    Check "payment_hash present" ($charge.payment_hash -like "0x*") $r.Body

    $r = Invoke-Curl GET "$ApiBase/api/cards?ckb_address=$ckbAddress"
    $list = From-Json $r.Body
    Check "spent_amount = 1" ($list.cards[0].spent_amount -eq 1) ("spent=" + $list.cards[0].spent_amount)
    Check "remaining = 1" ($list.cards[0].remaining -eq 1) ("remaining=" + $list.cards[0].remaining)

    Section "B3 - policy rejections"
    $r = Invoke-Curl POST "$ApiBase/api/v1/charge" $body
    Check "charge without token -> 401" ($r.Status -eq 401) $r.Body

    $r = Invoke-Curl POST "$ApiBase/api/v1/charge" $body @("Authorization: Bearer flk_live_bogus")
    Check "charge with unknown token -> 401" ($r.Status -eq 401) $r.Body

    $bad = Write-Body "charge-bad.json" @{ invoice = "not-an-invoice" }
    $r = Invoke-Curl POST "$ApiBase/api/v1/charge" $bad @("Authorization: Bearer $apiKey")
    Check "charge with invalid invoice -> 400" ($r.Status -eq 400) $r.Body

    Section "B4 - burn and reclaim"
    $r = Invoke-Curl POST "$ApiBase/api/cards/$cardID/burn"
    Check "POST burn -> 200" ($r.Status -eq 200) $r.Body
    $burn = From-Json $r.Body
    Check "status BURNED" ($burn.status -eq "BURNED") $r.Body
    Check "reclaimed_amount = 1" ($burn.reclaimed_amount -eq 1) ("reclaimed=" + $burn.reclaimed_amount)

    $r = Invoke-Curl GET "$ApiBase/api/cards?ckb_address=$ckbAddress"
    $list = From-Json $r.Body
    Check "burned card remaining = 0" ($list.cards[0].remaining -eq 0) ("remaining=" + $list.cards[0].remaining)
    Check "burned card status BURNED" ($list.cards[0].status -eq "BURNED") $r.Body

    $r = Invoke-Curl GET "$ApiBase/api/connect?ckb_address=$ckbAddress"
    $afterBurn = From-Json $r.Body
    Check "burn revoked the dApp pairing" ($afterBurn.pairs[0].status -eq "REVOKED") $r.Body

    $r = Invoke-Curl POST "$ApiBase/api/cards/$cardID/burn"
    Check "second burn -> 400" ($r.Status -eq 400) $r.Body
    Check "code ALREADY_BURNED" ((From-Json $r.Body).error.code -eq "ALREADY_BURNED") $r.Body

    $r = Invoke-Curl POST ("$ApiBase/api/cards/" + [guid]::NewGuid() + "/burn")
    Check "burn unknown card -> 404" ($r.Status -eq 404) $r.Body

    $r = Invoke-Curl POST "$ApiBase/api/v1/charge" $body @("Authorization: Bearer $apiKey")
    Check "charge with revoked token -> 401" ($r.Status -eq 401) $r.Body

    Section "B2 - ledger"
    $sql = "SELECT t.direction || ' ' || t.status || ' ' || t.amount FROM transactions t JOIN flick_cards c ON c.id = t.card_id JOIN users u ON u.id = c.user_id WHERE u.ckb_address = '$ckbAddress' ORDER BY t.created_at"
    $env:PGPASSWORD = "postgres"
    $ledger = @(& $Psql -d $DatabaseUrl -t -A -c $sql 2>&1)
    Write-Host ("  ledger: " + ($ledger -join " | "))
    Check "ledger has SETTLED CHARGE" ([bool](@($ledger | Where-Object { $_ -match "^CHARGE SETTLED 1\.000000$" }).Count)) ($ledger -join " | ")
    Check "ledger has BURN_RECLAIM" ([bool](@($ledger | Where-Object { $_ -match "^BURN_RECLAIM SETTLED 1\.000000$" }).Count)) ($ledger -join " | ")
} finally {
    Section "cleanup"
    if ($ckbAddress) {
        $env:PGPASSWORD = "postgres"
        $sql = "DELETE FROM users WHERE ckb_address = '$ckbAddress'"
        & $Psql -d $DatabaseUrl -q -c $sql 2>&1 | Out-Null
        $left = @(& $Psql -d $DatabaseUrl -t -A -c "SELECT count(*) FROM users WHERE ckb_address = '$ckbAddress'" 2>&1)
        Check "test user removed" (($left -join "").Trim() -eq "0") ($left -join "")
    }
    Remove-Item -Recurse -Force $script:Tmp -ErrorAction SilentlyContinue
}

Write-Host ""
if ($script:Failures -eq 0) {
    Write-Host ("RESULT: PASS (" + $script:Passes + " checks)") -ForegroundColor Green
    exit 0
}
Write-Host ("RESULT: FAIL (" + $script:Failures + " failed, " + $script:Passes + " passed)") -ForegroundColor Red
exit 1
