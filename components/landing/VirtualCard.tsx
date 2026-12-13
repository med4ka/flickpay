import { EmvChipIcon, SparkleIcon } from "@/components/icons/FlickPayIcons";

export type VirtualCardVariant = "copper" | "blue" | "obsidian";

interface VirtualCardProps {
  variant: VirtualCardVariant;
  lastFour: string;
  className?: string;
}

function CopperRaysArt() {
  return (
    <svg
      viewBox="0 0 420 264"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className="absolute inset-0 h-full w-full"
    >
      <defs>
        <linearGradient id="copper-base" x1="0" y1="0" x2="420" y2="264" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5D2608" />
          <stop offset="42%" stopColor="#260C02" />
          <stop offset="100%" stopColor="#140602" />
        </linearGradient>
        <radialGradient id="copper-core-glow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(86 218) rotate(-28) scale(360 220)">
          <stop offset="0%" stopColor="#FFE19A" stopOpacity="0.95" />
          <stop offset="28%" stopColor="#F59B2C" stopOpacity="0.72" />
          <stop offset="65%" stopColor="#A63F0C" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#1A0702" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="copper-ray-bright" x1="60" y1="220" x2="395" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF0BD" stopOpacity="0.9" />
          <stop offset="48%" stopColor="#F2942A" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#6E2204" stopOpacity="0.1" />
        </linearGradient>
        <linearGradient id="copper-ray-warm" x1="70" y1="230" x2="420" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD37E" stopOpacity="0.75" />
          <stop offset="55%" stopColor="#C95614" stopOpacity="0.52" />
          <stop offset="100%" stopColor="#2E0E03" stopOpacity="0.05" />
        </linearGradient>
        <linearGradient id="copper-sheen" x1="0" y1="0" x2="280" y2="190" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE0A6" stopOpacity="0.32" />
          <stop offset="35%" stopColor="#F59E3D" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </linearGradient>
      </defs>

      <rect width="420" height="264" fill="url(#copper-base)" />
      <rect width="420" height="264" fill="url(#copper-core-glow)" />

      {/* Sunburst copper/amber rays fanning from bottom-left across upper-right */}
      <g>
        <polygon points="72,226 160,-10 218,-10" fill="url(#copper-ray-bright)" opacity="0.58" />
        <polygon points="72,226 238,-10 302,-10" fill="url(#copper-ray-bright)" opacity="0.82" />
        <polygon points="72,226 322,-10 398,-10" fill="url(#copper-ray-bright)" opacity="0.92" />
        <polygon points="72,226 420,10 420,66" fill="url(#copper-ray-bright)" opacity="0.86" />
        <polygon points="72,226 420,86 420,136" fill="url(#copper-ray-warm)" opacity="0.82" />
        <polygon points="72,226 420,156 420,198" fill="url(#copper-ray-warm)" opacity="0.65" />
        <polygon points="72,226 420,214 420,252" fill="url(#copper-ray-warm)" opacity="0.48" />

        {/* Razor specular edge highlights along key rays */}
        <line x1="74" y1="224" x2="360" y2="0" stroke="#FFE9B3" strokeOpacity="0.5" strokeWidth="1.5" />
        <line x1="74" y1="224" x2="420" y2="38" stroke="#FFD68A" strokeOpacity="0.6" strokeWidth="2" />
        <line x1="74" y1="224" x2="420" y2="108" stroke="#F7A94B" strokeOpacity="0.45" strokeWidth="1.4" />
        <line x1="74" y1="224" x2="420" y2="174" stroke="#E07624" strokeOpacity="0.38" strokeWidth="1.2" />
      </g>

      {/* Top-left ambient bronze sheen */}
      <rect width="420" height="264" fill="url(#copper-sheen)" />
    </svg>
  );
}

function ElectricBlueWavesArt() {
  return (
    <svg
      viewBox="0 0 420 264"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className="absolute inset-0 h-full w-full"
    >
      <defs>
        <linearGradient id="blue-base" x1="0" y1="0" x2="420" y2="264" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#04113A" />
          <stop offset="48%" stopColor="#05174D" />
          <stop offset="100%" stopColor="#02081F" />
        </linearGradient>
        <radialGradient id="blue-ambient" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(275 118) rotate(148) scale(250 175)">
          <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.65" />
          <stop offset="42%" stopColor="#1D4ED8" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#020617" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="blue-ribbon-1" x1="25" y1="255" x2="415" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.1" />
          <stop offset="32%" stopColor="#2563EB" stopOpacity="0.88" />
          <stop offset="68%" stopColor="#38BDF8" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#E0F7FF" stopOpacity="0.85" />
        </linearGradient>
        <linearGradient id="blue-ribbon-2" x1="90" y1="270" x2="410" y2="5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0284C7" stopOpacity="0.2" />
          <stop offset="45%" stopColor="#00D2FF" stopOpacity="0.95" />
          <stop offset="80%" stopColor="#3B82F6" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#93C5FD" stopOpacity="0.4" />
        </linearGradient>
        <linearGradient id="blue-filament" x1="50" y1="250" x2="395" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.2" />
          <stop offset="45%" stopColor="#E0F9FF" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#7DD3FC" stopOpacity="0.5" />
        </linearGradient>
        <filter id="blue-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="8" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="blue-soft-blur" x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
      </defs>

      <rect width="420" height="264" fill="url(#blue-base)" />
      <rect width="420" height="264" fill="url(#blue-ambient)" />

      {/* Deep luminous nebula backdrop waves */}
      <g filter="url(#blue-soft-blur)" opacity="0.72">
        <path
          d="M-20 248 C 90 198, 178 186, 250 112 C 308 52, 368 20, 445 8 L 445 148 C 362 152, 305 180, 224 235 C 145 288, 45 280, -20 278 Z"
          fill="#0284C7"
        />
        <path
          d="M110 282 C 185 182, 232 90, 326 -14 L 404 -14 C 318 82, 286 172, 212 282 Z"
          fill="#2563EB"
        />
      </g>

      {/* Flowing electric blue silk ribbons */}
      <g filter="url(#blue-glow)">
        <path
          d="M-15 245 C 88 182, 195 215, 290 112 C 344 54, 388 30, 435 18"
          stroke="url(#blue-ribbon-1)"
          strokeWidth="20"
          strokeLinecap="round"
          opacity="0.65"
        />
        <path
          d="M128 278 C 192 178, 220 96, 315 -10"
          stroke="url(#blue-ribbon-2)"
          strokeWidth="26"
          strokeLinecap="round"
          opacity="0.58"
        />
        <path
          d="M12 262 C 118 228, 206 168, 280 124 C 338 89, 386 92, 442 74"
          stroke="url(#blue-ribbon-2)"
          strokeWidth="12"
          strokeLinecap="round"
          opacity="0.75"
        />
      </g>

      {/* Crisp bright cyan-white core light filaments */}
      <g>
        <path
          d="M-10 242 C 92 184, 196 206, 288 108 C 342 50, 386 24, 432 14"
          stroke="url(#blue-filament)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M142 274 C 202 182, 232 98, 324 -8"
          stroke="url(#blue-filament)"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.92"
        />
        <path
          d="M35 268 C 142 222, 220 162, 304 118 C 354 92, 396 88, 436 78"
          stroke="#BAE6FD"
          strokeOpacity="0.68"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M168 274 C 228 192, 256 126, 344 12"
          stroke="#E0F7FF"
          strokeOpacity="0.55"
          strokeWidth="1.15"
          strokeLinecap="round"
        />
      </g>

      {/* Specular diagonal glass catchlight */}
      <path
        d="M0 0 H210 L90 264 H0 Z"
        fill="url(#blue-filament)"
        opacity="0.06"
      />
    </svg>
  );
}

function ObsidianRipplesArt() {
  return (
    <svg
      viewBox="0 0 420 264"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className="absolute inset-0 h-full w-full"
    >
      <defs>
        <linearGradient id="obs-base" x1="0" y1="0" x2="420" y2="264" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1D222B" />
          <stop offset="50%" stopColor="#0E1117" />
          <stop offset="100%" stopColor="#090B0F" />
        </linearGradient>
        <linearGradient id="obs-ring-highlight" x1="120" y1="220" x2="395" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#334155" stopOpacity="0.35" />
          <stop offset="48%" stopColor="#94A3B8" stopOpacity="0.62" />
          <stop offset="78%" stopColor="#F8FAFC" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#64748B" stopOpacity="0.45" />
        </linearGradient>
        <linearGradient id="obs-ring-band" x1="100" y1="240" x2="390" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0B0D12" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#262C38" stopOpacity="0.88" />
          <stop offset="82%" stopColor="#CBD5E1" stopOpacity="0.46" />
          <stop offset="100%" stopColor="#11141B" stopOpacity="0.92" />
        </linearGradient>
        <radialGradient id="obs-sheen" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(328 64) rotate(140) scale(220 140)">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
          <stop offset="45%" stopColor="#94A3B8" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="420" height="264" fill="url(#obs-base)" />

      {/* Sculptural concentric dark titanium elliptical ripples */}
      <g transform="rotate(-12 268 134)">
        {[
          { rx: 224, ry: 122, sw: 14 },
          { rx: 192, ry: 103, sw: 12 },
          { rx: 160, ry: 85, sw: 11 },
          { rx: 128, ry: 67, sw: 10 },
          { rx: 96, ry: 50, sw: 9 },
          { rx: 64, ry: 33, sw: 8 },
        ].map((ring, idx) => (
          <g key={idx}>
            <ellipse
              cx="268"
              cy="134"
              rx={ring.rx}
              ry={ring.ry}
              stroke="url(#obs-ring-band)"
              strokeWidth={ring.sw}
            />
            <ellipse
              cx="268"
              cy="134"
              rx={ring.rx + 1.5}
              ry={ring.ry + 1}
              stroke="url(#obs-ring-highlight)"
              strokeWidth="1.3"
              opacity={0.85 - idx * 0.08}
            />
          </g>
        ))}

        {/* Smooth center dark metallic dome */}
        <ellipse
          cx="268"
          cy="134"
          rx="42"
          ry="21"
          fill="#11141B"
          stroke="url(#obs-ring-highlight)"
          strokeWidth="1.2"
          opacity="0.85"
        />
      </g>

      {/* Specular chrome light sweep on upper-right */}
      <rect width="420" height="264" fill="url(#obs-sheen)" />
    </svg>
  );
}

const VARIANT_STYLES: Record<
  VirtualCardVariant,
  {
    rimClass: string;
    shadowStyle: string;
    chipPrefix: string;
  }
> = {
  copper: {
    rimClass: "ring-1 ring-[#F6C958]/45 border border-[#FFCE82]/30",
    shadowStyle:
      "0 22px 48px -12px rgba(0, 0, 0, 0.8), 0 0 28px -6px rgba(242, 140, 40, 0.32)",
    chipPrefix: "copper",
  },
  blue: {
    rimClass: "ring-1 ring-[#7DD3FC]/55 border border-[#BAE6FD]/40",
    shadowStyle:
      "0 30px 64px -10px rgba(0, 0, 0, 0.88), 0 0 42px -8px rgba(37, 99, 235, 0.45)",
    chipPrefix: "blue",
  },
  obsidian: {
    rimClass: "ring-1 ring-white/30 border border-slate-300/25",
    shadowStyle:
      "0 22px 48px -12px rgba(0, 0, 0, 0.84), 0 0 24px -8px rgba(226, 232, 240, 0.16)",
    chipPrefix: "obsidian",
  },
};

export function VirtualCard({
  variant,
  lastFour,
  className = "",
}: VirtualCardProps) {
  const styles = VARIANT_STYLES[variant];

  return (
    <div
      style={{
        containerType: "inline-size",
        boxShadow: styles.shadowStyle,
      }}
      className={`relative aspect-[1.586/1] w-full overflow-hidden rounded-[12px] sm:rounded-[16px] md:rounded-[18px] select-none ${styles.rimClass} ${className}`}
    >
      {/* Bespoke card surface art */}
      {variant === "copper" && <CopperRaysArt />}
      {variant === "blue" && <ElectricBlueWavesArt />}
      {variant === "obsidian" && <ObsidianRipplesArt />}

      {/* Subtle glass top-edge catchlight & inner depth bezel */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit]"
        style={{
          boxShadow:
            "inset 0 1px 1px rgba(255,255,255,0.42), inset 0 -1px 2px rgba(0,0,0,0.55)",
        }}
      />

      {/* Card foreground metadata scaled proportionally via container inline-size units */}
      <div className="relative z-10 flex h-full w-full flex-col justify-between p-[7.5cqi]">
        {/* Top Row: FlickPay Brand Mark */}
        <div className="flex items-center gap-[2.2cqi]">
          <SparkleIcon
            tone="white"
            className="h-[6.2cqi] w-[6.2cqi] text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.5)]"
          />
          <span className="text-[6.8cqi] font-bold leading-none tracking-[-0.025em] text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.45)]">
            FlickPay
          </span>
        </div>

        {/* Middle Row: Metallic EMV Smart Chip */}
        <div className="my-auto pt-[1.5cqi]">
          <EmvChipIcon
            idPrefix={styles.chipPrefix}
            className="h-[10.8cqi] w-[14.2cqi] drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]"
          />
        </div>

        {/* Bottom Row: RUSD Asset Label & Masked Card Number */}
        <div className="flex items-end justify-between">
          <span className="text-[6cqi] font-medium leading-none tracking-[0.04em] text-white/95 drop-shadow-[0_1px_3px_rgba(0,0,0,0.6)]">
            RUSD
          </span>

          <span className="inline-flex items-center gap-[2.6cqi] font-mono text-[5.4cqi] font-medium leading-none tracking-[0.04em] text-white/95 tabular-nums drop-shadow-[0_1px_3px_rgba(0,0,0,0.65)]">
            <span className="inline-flex items-center gap-[1.15cqi]" aria-hidden="true">
              <span className="h-[1.35cqi] w-[1.35cqi] rounded-full bg-white/95" />
              <span className="h-[1.35cqi] w-[1.35cqi] rounded-full bg-white/95" />
              <span className="h-[1.35cqi] w-[1.35cqi] rounded-full bg-white/95" />
              <span className="h-[1.35cqi] w-[1.35cqi] rounded-full bg-white/95" />
            </span>
            <span>{lastFour}</span>
          </span>
        </div>
      </div>
    </div>
  );
}
