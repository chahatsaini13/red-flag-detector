type Props = { className?: string };

export function Butterfly({ className }: Props) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <g fill="#ff9fc0" stroke="#fff" strokeWidth="3">
        <path d="M31 31C22 6 2 8 6 24c2 9 13 11 25 9Z" />
        <path d="M33 31C42 6 62 8 58 24c-2 9-13 11-25 9Z" />
        <path d="M31 34c-13-1-22 6-18 15 5 10 17 2 18-13Z" />
        <path d="M33 34c13-1 22 6 18 15-5 10-17 2-18-13Z" />
      </g>
      <rect x="30" y="20" width="4" height="30" rx="2" fill="#561a3a" />
    </svg>
  );
}

export function Flower({ className }: Props) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      {[0, 72, 144, 216, 288].map((angle) => (
        <ellipse
          key={angle}
          cx="32"
          cy="17"
          rx="11"
          ry="15"
          fill="#ffc9dc"
          stroke="#fff"
          strokeWidth="3"
          transform={`rotate(${angle} 32 32)`}
        />
      ))}
      <circle cx="32" cy="32" r="8" fill="#ffd66b" />
    </svg>
  );
}

export function Shell({ className }: Props) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path
        d="M32 56 6 30C4 16 18 8 32 8s28 8 26 22Z"
        fill="#ffd9c7"
        stroke="#fff"
        strokeWidth="3"
      />
      <path
        d="M32 54 16 20M32 54 32 12M32 54 48 20"
        stroke="#ec8f7a"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

export default function Decor() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <Butterfly className="absolute left-[4%] top-24 hidden w-16 -rotate-12 md:block" />
      <Flower className="absolute right-[6%] top-16 hidden w-14 rotate-12 md:block" />
      <Shell className="absolute bottom-24 left-[8%] hidden w-14 -rotate-6 md:block" />
      <Butterfly className="absolute bottom-40 right-[5%] hidden w-12 rotate-12 md:block" />
      <Flower className="absolute left-[10%] top-1/2 hidden w-9 lg:block" />
      <svg viewBox="0 0 1440 160" preserveAspectRatio="none" className="absolute bottom-0 h-28 w-full">
        <path d="M0 80c180-60 360 60 720 10s540 40 720-10v80H0Z" fill="#9bdcd2" opacity="0.45" />
        <path d="M0 110c240 40 420-50 720-10s480 30 720-20v80H0Z" fill="#ffffff" opacity="0.85" />
      </svg>
    </div>
  );
}
