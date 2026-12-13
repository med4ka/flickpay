import type { SVGProps } from "react";

interface SparkleIconProps extends SVGProps<SVGSVGElement> {
  /** Use warm gold gradient (brand navbar) or inherit/white fill (on virtual cards) */
  tone?: "gold" | "white";
}

export function SparkleIcon({
  tone = "gold",
  className = "h-6 w-6",
  ...props
}: SparkleIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path
        d="M12 1.25C12.55 6.85 15.15 11.45 22.75 12C15.15 12.55 12.55 17.15 12 22.75C11.45 17.15 8.85 12.55 1.25 12C8.85 11.45 11.45 6.85 12 1.25Z"
        fill={tone === "gold" ? "#F6C958" : "currentColor"}
      />
    </svg>
  );
}

export function ArrowUpRightIcon({
  className = "h-3.5 w-3.5",
  ...props
}: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path
        d="M4.75 11.25L11.25 4.75M11.25 4.75H5.75M11.25 4.75V10.25"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ArrowDownIcon({
  className = "h-3.5 w-3.5",
  ...props
}: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path
        d="M8 3.25V12.75M8 12.75L4.25 9M8 12.75L11.75 9"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function EmvChipIcon({
  className = "h-7 w-9",
  idPrefix = "chip",
}: {
  className?: string;
  idPrefix?: string;
}) {
  const gradId = `${idPrefix}-metal-grad`;
  const sheenId = `${idPrefix}-sheen-grad`;

  return (
    <svg
      viewBox="0 0 46 35"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient
          id={gradId}
          x1="2"
          y1="2"
          x2="44"
          y2="33"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#ECEFF4" />
          <stop offset="35%" stopColor="#C8CFD9" />
          <stop offset="68%" stopColor="#9DA6B4" />
          <stop offset="100%" stopColor="#DDE2EA" />
        </linearGradient>
        <linearGradient
          id={sheenId}
          x1="0"
          y1="0"
          x2="46"
          y2="0"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.25" />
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
        strokeOpacity="0.55"
        strokeWidth="0.9"
      />
      <rect
        x="1"
        y="1"
        width="44"
        height="33"
        rx="6"
        fill={`url(#${sheenId})`}
      />

      {/* Contact pad grooves */}
      <g
        stroke="#4B5563"
        strokeOpacity="0.65"
        strokeWidth="1.05"
        strokeLinecap="round"
      >
        {/* Center vertical & horizontal rails */}
        <line x1="16" y1="1.5" x2="16" y2="33.5" />
        <line x1="30" y1="1.5" x2="30" y2="33.5" />
        <line x1="1.5" y1="12" x2="16" y2="12" />
        <line x1="1.5" y1="23" x2="16" y2="23" />
        <line x1="30" y1="12" x2="44.5" y2="12" />
        <line x1="30" y1="23" x2="44.5" y2="23" />
        {/* Center rectangular core */}
        <rect
          x="16"
          y="9.5"
          width="14"
          height="16"
          rx="2.5"
          fill="none"
        />
      </g>
    </svg>
  );
}

export function ShieldPlusIcon({
  className = "h-5 w-5",
  ...props
}: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path
        d="M12 2.75L4.75 5.65V11.2C4.75 16.05 7.82 20.16 12 21.5C16.18 20.16 19.25 16.05 19.25 11.2V5.65L12 2.75Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 8.75V14.75M9 11.75H15"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ShieldCheckIcon({
  className = "h-5 w-5",
  ...props
}: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path
        d="M12 2.75L4.75 5.65V11.2C4.75 16.05 7.82 20.16 12 21.5C16.18 20.16 19.25 16.05 19.25 11.2V5.65L12 2.75Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9 12.1L11.1 14.2L15.25 9.85"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SlidersIcon({
  className = "h-7 w-7",
  ...props
}: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path
        d="M4 9H12.5M18.5 9H24"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
      />
      <circle
        cx="15.5"
        cy="9"
        r="3"
        stroke="currentColor"
        strokeWidth="1.85"
      />
      <path
        d="M4 19H7.5M13.5 19H24"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
      />
      <circle
        cx="10.5"
        cy="19"
        r="3"
        stroke="currentColor"
        strokeWidth="1.85"
      />
    </svg>
  );
}

export function ChainLinkIcon({
  className = "h-7 w-7",
  ...props
}: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path
        d="M11.6 16.4L16.4 11.6"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
      />
      <path
        d="M15.2 18.8L12.7 21.3C10.95 23.05 8.1 23.05 6.35 21.3C4.6 19.55 4.6 16.7 6.35 14.95L8.85 12.45"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12.8 9.2L15.3 6.7C17.05 4.95 19.9 4.95 21.65 6.7C23.4 8.45 23.4 11.3 21.65 13.05L19.15 15.55"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function FlameIcon({
  className = "h-7 w-7",
  ...props
}: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path
        d="M14.2 3.2C14.7 6.8 11.8 8.9 10.6 10.8C9.9 11.9 9.5 13.2 9.5 14.5C9.5 12.9 8.4 11.6 7.5 10.9C5.8 12.7 5 15 5 17.2C5 21.5 8.8 24.7 13.8 24.7C19 24.7 22.8 21.1 22.8 16.2C22.8 10.6 18.5 6.1 14.2 3.2Z"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14 24.5C11.7 24.5 10.2 22.9 10.2 20.8C10.2 19.1 11.3 17.8 12.9 16.8C13.5 18.1 14.8 18.8 15.8 19.7C16.7 20.5 17.1 21.5 17.1 22.3C17.1 23.6 15.8 24.5 14 24.5Z"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function RotateCcwIcon({
  className = "h-3.5 w-3.5",
  ...props
}: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path
        d="M2.75 6.5H6.25V3"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M3.15 6.35A5.25 5.25 0 1 1 3.7 11.15"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
