export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="tutur-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5af5b4" />
          <stop offset="1" stopColor="#16a571" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#tutur-g)" />
      <g fill="#04140e">
        <rect x="6" y="13" width="2.6" height="6" rx="1.3" />
        <rect x="10.4" y="9" width="2.6" height="14" rx="1.3" />
        <rect x="14.8" y="11.5" width="2.6" height="9" rx="1.3" />
        <rect x="19.2" y="14" width="7" height="2.4" rx="1.2" />
        <rect x="19.2" y="18.2" width="5" height="2.4" rx="1.2" />
        <rect x="19.2" y="9.8" width="7" height="2.4" rx="1.2" />
      </g>
    </svg>
  );
}

export function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" fill="currentColor" />
    </svg>
  );
}

export function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" />
      <rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" />
    </svg>
  );
}

export function MicIcon({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <rect x="8.5" y="3" width="7" height="12" rx="3.5" fill="currentColor" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function SparkIcon({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path d="M12 2.5l2.1 6.1 6.4 1.9-6.4 1.9L12 18.5l-2.1-6.1-6.4-1.9 6.4-1.9L12 2.5Z" fill="currentColor" />
      <path d="M19 15l.9 2.4 2.1.6-2.1.6L19 21l-.9-2.4-2.1-.6 2.1-.6L19 15Z" fill="currentColor" opacity=".7" />
    </svg>
  );
}

export function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z" fill="currentColor" />
    </svg>
  );
}

export function CheckIcon({ size = 14 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path d="M4.5 12.5l4.5 4.5L19.5 6.5" stroke="currentColor" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function DoubleCheck() {
  return (
    <svg viewBox="0 0 18 12" width="16" height="11" aria-hidden="true">
      <path d="M1 6.5 4.2 9.7 10.5 2.5M7.2 9.7 13.5 2.5M5.6 6.6 7.4 8.4" stroke="#53bdeb" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function KeyboardIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <rect x="2.5" y="6" width="19" height="12" rx="2.5" stroke="currentColor" strokeWidth="1.7" fill="none" />
      <path d="M6 10h1M9.5 10h1M13 10h1M16.5 10h1M7 14h10" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function WarnIcon({ size = 14 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path d="M12 3.5 22 20.5H2L12 3.5Z" fill="currentColor" />
      <path d="M12 10v4.5M12 17.2v.3" stroke="#1a1206" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
