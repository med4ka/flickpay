import type { SVGProps } from "react";

export function BrandSparkleIcon({
  tone = "gold",
  className = "h-5 w-5",
  ...props
}: SVGProps<SVGSVGElement> & { tone?: "gold" | "white" }) {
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

export function CardsNavIcon({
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
      <rect
        x="3"
        y="5.5"
        width="18"
        height="13"
        rx="2.6"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path
        d="M3.5 10H20.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M7 14.5H10.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ConnectNavIcon({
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
        d="M10 14L14 10"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M13 16.5L10.8 18.7C9.3 20.2 6.8 20.2 5.3 18.7C3.8 17.2 3.8 14.7 5.3 13.2L7.5 11"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M11 7.5L13.2 5.3C14.7 3.8 17.2 3.8 18.7 5.3C20.2 6.8 20.2 9.3 18.7 10.8L16.5 13"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function TopUpNavIcon({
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
      <circle
        cx="12"
        cy="12"
        r="8.75"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path
        d="M12 8.25V15.75M8.25 12H15.75"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function WalletIcon({
  className = "h-4 w-4",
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
        d="M4 7.5C4 6.12 5.12 5 6.5 5H18.5C19.33 5 20 5.67 20 6.5V8.5H16.5C14.84 8.5 13.5 9.84 13.5 11.5C13.5 13.16 14.84 14.5 16.5 14.5H20V17.5C20 18.33 19.33 19 18.5 19H6.5C5.12 19 4 17.88 4 16.5V7.5Z"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
      <path
        d="M20 9.5H16.5C15.4 9.5 14.5 10.4 14.5 11.5C14.5 12.6 15.4 13.5 16.5 13.5H20V9.5Z"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
      <circle cx="16.75" cy="11.5" r="0.75" fill="currentColor" />
    </svg>
  );
}

export function VaultIcon({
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
      <rect
        x="3.5"
        y="4.5"
        width="21"
        height="19"
        rx="3"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <circle
        cx="14"
        cy="14"
        r="4.25"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <circle cx="14" cy="14" r="1.25" fill="currentColor" />
      <path
        d="M6.5 8.5H8M6.5 19.5H8M20 8.5H21.5M20 19.5H21.5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CheckCircleIcon({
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
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path
        d="M8.5 12.2L10.8 14.5L15.6 9.6"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ShieldAlertIcon({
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
        d="M12 3L4.75 5.8V11.3C4.75 16.1 7.82 20.16 12 21.5C16.18 20.16 19.25 16.1 19.25 11.3V5.8L12 3Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M12 8.75V15.25M8.75 12H15.25"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function FlameOutlineIcon({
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
        d="M12.3 3C12.8 6.1 10.3 7.8 9.2 9.6C8.6 10.6 8.3 11.7 8.3 12.8C8.3 11.4 7.4 10.3 6.6 9.7C5.1 11.3 4.5 13.3 4.5 15.2C4.5 19 7.8 21.75 12 21.75C16.4 21.75 19.5 18.7 19.5 14.5C19.5 9.7 15.9 5.6 12.3 3Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LightningIcon({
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
        d="M13.25 2.75L5.5 13.25H11.75L10.75 21.25L18.5 10.75H12.25L13.25 2.75Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function CubeIcon({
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
        d="M12 3L19.5 7.25V16.75L12 21L4.5 16.75V7.25L12 3Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M4.5 7.25L12 11.5L19.5 7.25M12 11.5V21"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CoinStackIcon({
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
      <ellipse
        cx="12"
        cy="6.75"
        rx="6.75"
        ry="2.75"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <path
        d="M5.25 6.75V12C5.25 13.52 8.27 14.75 12 14.75C15.73 14.75 18.75 13.52 18.75 12V6.75"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <path
        d="M5.25 12V17.25C5.25 18.77 8.27 20 12 20C15.73 20 18.75 18.77 18.75 17.25V12"
        stroke="currentColor"
        strokeWidth="1.7"
      />
    </svg>
  );
}

export function CopyIcon({
  className = "h-4 w-4",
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
      <rect
        x="9"
        y="9"
        width="10.5"
        height="10.5"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path
        d="M15 9V6.5C15 5.4 14.1 4.5 13 4.5H6.5C5.4 4.5 4.5 5.4 4.5 6.5V13C4.5 14.1 5.4 15 6.5 15H9"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function QrScanIcon({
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
        d="M4.5 8.5V6.5C4.5 5.4 5.4 4.5 6.5 4.5H8.5M15.5 4.5H17.5C18.6 4.5 19.5 5.4 19.5 6.5V8.5M19.5 15.5V17.5C19.5 18.6 18.6 19.5 17.5 19.5H15.5M8.5 19.5H6.5C5.4 19.5 4.5 18.6 4.5 17.5V15.5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <rect x="7.5" y="7.5" width="3.5" height="3.5" rx="0.6" stroke="currentColor" strokeWidth="1.5" />
      <rect x="13" y="7.5" width="3.5" height="3.5" rx="0.6" stroke="currentColor" strokeWidth="1.5" />
      <rect x="7.5" y="13" width="3.5" height="3.5" rx="0.6" stroke="currentColor" strokeWidth="1.5" />
      <path d="M13.5 13.5H16.5V16.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function NetworkNodesIcon({
  className = "h-6 w-6",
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
      <circle cx="12" cy="5.5" r="2.25" stroke="currentColor" strokeWidth="1.65" />
      <circle cx="6" cy="18" r="2.25" stroke="currentColor" strokeWidth="1.65" />
      <circle cx="18" cy="18" r="2.25" stroke="currentColor" strokeWidth="1.65" />
      <path
        d="M12 7.75V12M12 12L7.5 16.25M12 12L16.5 16.25"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function LayersIcon({
  className = "h-6 w-6",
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
        d="M12 4.25L3.75 8.5L12 12.75L20.25 8.5L12 4.25Z"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
      <path
        d="M3.75 12.25L12 16.5L20.25 12.25M3.75 16L12 20.25L20.25 16"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
