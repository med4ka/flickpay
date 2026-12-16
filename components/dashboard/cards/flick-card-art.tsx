"use client";

import { useId } from "react";
import { BrandSparkleIcon } from "@/components/dashboard/dashboard-icons";
import type { CardThemeVariant } from "@/lib/dashboard/types";

interface FlickCardArtProps {
  variant: CardThemeVariant;
  lastFour: string;
  asset?: string;
  dimmed?: boolean;
  className?: string;
}

function CardEmvChip({ uid }: { uid: string }) {
  const gradId = `${uid}-chip-metal`;
  return (
    <svg viewBox="0 0 46 35" fill="none" aria-hidden="true" className="h-[11cqi] w-[14.5cqi]">
      <defs>
        <linearGradient id={gradId} x1="2" y1="2" x2="44" y2="33" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ECEFF4" />
          <stop offset="40%" stopColor="#C4CBD6" />
          <stop offset="75%" stopColor="#939CAB" />
          <stop offset="100%" stopColor="#DDE2EA" />
        </linearGradient>
      </defs>
      <rect
        x="1"
        y="1"
        width="44"
        height="33"
        rx="6"
        fill={`url(#${gradId})`}
        stroke="#F8FAFC"
        strokeOpacity="0.5"
        strokeWidth="0.9"
      />
      <g stroke="#4B5563" strokeOpacity="0.65" strokeWidth="1.05" strokeLinecap="round">
        <line x1="16" y1="1.5" x2="16" y2="33.5" />
        <line x1="30" y1="1.5" x2="30" y2="33.5" />
        <line x1="1.5" y1="12" x2="16" y2="12" />
        <line x1="1.5" y1="23" x2="16" y2="23" />
        <line x1="30" y1="12" x2="44.5" y2="12" />
        <line x1="30" y1="23" x2="44.5" y2="23" />
        <rect x="16" y="9.5" width="14" height="16" rx="2.5" fill="none" />
      </g>
    </svg>
  );
}

function BlueArt({ uid }: { uid: string }) {
  const baseId = `${uid}-blue-base`;
  const glowId = `${uid}-blue-glow`;
  const rib1Id = `${uid}-blue-rib1`;
  const rib2Id = `${uid}-blue-rib2`;
  return (
    <svg viewBox="0 0 420 264" fill="none" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="absolute inset-0 h-full w-full">
      <defs>
        <linearGradient id={baseId} x1="0" y1="0" x2="420" y2="264" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#04123E" />
          <stop offset="50%" stopColor="#071C5A" />
          <stop offset="100%" stopColor="#02081F" />
        </linearGradient>
        <radialGradient id={glowId} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(285 110) rotate(148) scale(240 165)">
          <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.72" />
          <stop offset="45%" stopColor="#1D4ED8" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#020617" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={rib1Id} x1="20" y1="255" x2="415" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.15" />
          <stop offset="35%" stopColor="#2563EB" stopOpacity="0.9" />
          <stop offset="72%" stopColor="#38BDF8" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#E0F7FF" stopOpacity="0.88" />
        </linearGradient>
        <linearGradient id={rib2Id} x1="85" y1="265" x2="405" y2="10" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0284C7" stopOpacity="0.2" />
          <stop offset="48%" stopColor="#00D2FF" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#93C5FD" stopOpacity="0.45" />
        </linearGradient>
      </defs>
      <rect width="420" height="264" fill={`url(#${baseId})`} />
      <rect width="420" height="264" fill={`url(#${glowId})`} />
      <path d="M-15 245 C 88 182, 195 215, 290 112 C 344 54, 388 30, 435 18" stroke={`url(#${rib1Id})`} strokeWidth="22" strokeLinecap="round" opacity="0.65" />
      <path d="M128 278 C 192 178, 220 96, 315 -10" stroke={`url(#${rib2Id})`} strokeWidth="26" strokeLinecap="round" opacity="0.55" />
      <path d="M12 262 C 118 228, 206 168, 280 124 C 338 89, 386 92, 442 74" stroke={`url(#${rib2Id})`} strokeWidth="11" strokeLinecap="round" opacity="0.72" />
      <path d="M-10 242 C 92 184, 196 206, 288 108 C 342 50, 386 24, 432 14" stroke="#E0F9FF" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
      <path d="M142 274 C 202 182, 232 98, 324 -8" stroke="#BAE6FD" strokeWidth="1.8" strokeLinecap="round" opacity="0.85" />
    </svg>
  );
}

function CopperArt({ uid }: { uid: string }) {
  const baseId = `${uid}-copper-base`;
  const glowId = `${uid}-copper-glow`;
  const rayId = `${uid}-copper-ray`;
  const warmId = `${uid}-copper-warm`;
  return (
    <svg viewBox="0 0 420 264" fill="none" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="absolute inset-0 h-full w-full">
      <defs>
        <linearGradient id={baseId} x1="0" y1="0" x2="420" y2="264" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#652B09" />
          <stop offset="45%" stopColor="#280D02" />
          <stop offset="100%" stopColor="#140602" />
        </linearGradient>
        <radialGradient id={glowId} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(86 218) rotate(-28) scale(360 220)">
          <stop offset="0%" stopColor="#FFE19A" stopOpacity="0.92" />
          <stop offset="30%" stopColor="#F59B2C" stopOpacity="0.7" />
          <stop offset="68%" stopColor="#A63F0C" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#1A0702" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={rayId} x1="60" y1="220" x2="395" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF0BD" stopOpacity="0.88" />
          <stop offset="50%" stopColor="#F2942A" stopOpacity="0.68" />
          <stop offset="100%" stopColor="#6E2204" stopOpacity="0.1" />
        </linearGradient>
        <linearGradient id={warmId} x1="70" y1="230" x2="420" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD37E" stopOpacity="0.72" />
          <stop offset="55%" stopColor="#C95614" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#2E0E03" stopOpacity="0.06" />
        </linearGradient>
      </defs>
      <rect width="420" height="264" fill={`url(#${baseId})`} />
      <rect width="420" height="264" fill={`url(#${glowId})`} />
      <polygon points="72,226 160,-10 218,-10" fill={`url(#${rayId})`} opacity="0.55" />
      <polygon points="72,226 238,-10 302,-10" fill={`url(#${rayId})`} opacity="0.8" />
      <polygon points="72,226 322,-10 398,-10" fill={`url(#${rayId})`} opacity="0.9" />
      <polygon points="72,226 420,10 420,66" fill={`url(#${rayId})`} opacity="0.84" />
      <polygon points="72,226 420,86 420,136" fill={`url(#${warmId})`} opacity="0.8" />
      <polygon points="72,226 420,156 420,198" fill={`url(#${warmId})`} opacity="0.62" />
      <line x1="74" y1="224" x2="420" y2="38" stroke="#FFD68A" strokeOpacity="0.58" strokeWidth="1.8" />
      <line x1="74" y1="224" x2="420" y2="108" stroke="#F7A94B" strokeOpacity="0.45" strokeWidth="1.4" />
    </svg>
  );
}

function SilverArt({ uid }: { uid: string }) {
  const baseId = `${uid}-silver-base`;
  const ringHiId = `${uid}-silver-hi`;
  const ringBandId = `${uid}-silver-band`;
  return (
    <svg viewBox="0 0 420 264" fill="none" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="absolute inset-0 h-full w-full">
      <defs>
        <linearGradient id={baseId} x1="0" y1="0" x2="420" y2="264" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#262C37" />
          <stop offset="50%" stopColor="#12161F" />
          <stop offset="100%" stopColor="#090B0F" />
        </linearGradient>
        <linearGradient id={ringHiId} x1="120" y1="220" x2="395" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#475569" stopOpacity="0.35" />
          <stop offset="50%" stopColor="#94A3B8" stopOpacity="0.62" />
          <stop offset="80%" stopColor="#F8FAFC" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#64748B" stopOpacity="0.45" />
        </linearGradient>
        <linearGradient id={ringBandId} x1="100" y1="240" x2="390" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0B0D12" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#2B3240" stopOpacity="0.88" />
          <stop offset="85%" stopColor="#CBD5E1" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#11141B" stopOpacity="0.92" />
        </linearGradient>
      </defs>
      <rect width="420" height="264" fill={`url(#${baseId})`} />
      <g transform="rotate(-12 268 134)">
        {[
          { rx: 215, ry: 118, sw: 13 },
          { rx: 180, ry: 98, sw: 11 },
          { rx: 145, ry: 78, sw: 10 },
          { rx: 110, ry: 59, sw: 9 },
          { rx: 75, ry: 40, sw: 8 },
        ].map((ring, idx) => (
          <g key={idx}>
            <ellipse cx="268" cy="134" rx={ring.rx} ry={ring.ry} stroke={`url(#${ringBandId})`} strokeWidth={ring.sw} />
            <ellipse cx="268" cy="134" rx={ring.rx + 1.5} ry={ring.ry + 1} stroke={`url(#${ringHiId})`} strokeWidth="1.2" opacity={0.82 - idx * 0.08} />
          </g>
        ))}
      </g>
    </svg>
  );
}

const RIM_MAP: Record<CardThemeVariant, string> = {
  blue: "ring-1 ring-[#38BDF8]/45 border border-[#7DD3FC]/35",
  copper: "ring-1 ring-[#F59E0B]/45 border border-[#FBBF24]/30",
  silver: "ring-1 ring-white/25 border border-slate-300/20",
};

export function FlickCardArt({
  variant,
  lastFour,
  asset = "RUSD",
  dimmed = false,
  className = "",
}: FlickCardArtProps) {
  const uid = useId().replace(/:/g, "");

  return (
    <div
      style={{ containerType: "inline-size" }}
      className={`relative aspect-[1.586/1] w-full overflow-hidden rounded-[12px] select-none shadow-[0_14px_30px_-10px_rgba(0,0,0,0.8)] ${RIM_MAP[variant]} ${
        dimmed ? "opacity-75 grayscale-[25%]" : ""
      } ${className}`}
    >
      {variant === "blue" && <BlueArt uid={uid} />}
      {variant === "copper" && <CopperArt uid={uid} />}
      {variant === "silver" && <SilverArt uid={uid} />}

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit]"
        style={{
          boxShadow:
            "inset 0 1px 1px rgba(255,255,255,0.38), inset 0 -1px 2px rgba(0,0,0,0.5)",
        }}
      />

      <div className="relative z-10 flex h-full w-full flex-col justify-between p-[7.5cqi]">
        <div className="flex items-center gap-[2.2cqi]">
          <BrandSparkleIcon
            tone="white"
            className="h-[6cqi] w-[6cqi] text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.5)]"
          />
          <span className="text-[6.8cqi] font-bold leading-none tracking-[-0.02em] text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.5)]">
            FlickPay
          </span>
        </div>

        <div className="my-auto pt-[1.5cqi]">
          <CardEmvChip uid={uid} />
        </div>

        <div className="flex items-end justify-between">
          <span className="text-[6cqi] font-medium leading-none tracking-[0.04em] text-white/95">
            {asset}
          </span>
          <span className="inline-flex items-center gap-[2.2cqi] font-mono text-[5.4cqi] font-medium leading-none text-white/95 tabular-nums">
            <span className="inline-flex items-center gap-[1cqi]" aria-hidden="true">
              <span className="h-[1.25cqi] w-[1.25cqi] rounded-full bg-white/95" />
              <span className="h-[1.25cqi] w-[1.25cqi] rounded-full bg-white/95" />
              <span className="h-[1.25cqi] w-[1.25cqi] rounded-full bg-white/95" />
              <span className="h-[1.25cqi] w-[1.25cqi] rounded-full bg-white/95" />
            </span>
            <span>{lastFour}</span>
          </span>
        </div>
      </div>
    </div>
  );
}
