export function CivicLogoMark({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Location pin silhouette in Indigo (lifted Indigo in dark mode) */}
      <path
        d="M20 3C11.716 3 5 9.716 5 18C5 27.6 18.2 36.2 19.35 36.93C19.75 37.18 20.25 37.18 20.65 36.93C21.8 36.2 35 27.6 35 18C35 9.716 28.284 3 20 3Z"
        className="fill-[#4f46e5] dark:fill-[#6366f1]"
      />
      {/* City skyline bars inside the pin */}
      <rect x="12" y="17" width="4.5" height="9" rx="1" fill="#e0e7ff" />
      <rect x="17.75" y="11.5" width="4.5" height="14.5" rx="1" className="fill-[#7c3aed] dark:fill-[#c4b5fd]" />
      <rect x="23.5" y="14.5" width="4.5" height="11.5" rx="1" fill="#e0e7ff" />
      {/* Subtle connecting bridge arc symbolizing "Setu" */}
      <path
        d="M11 26.5C15.5 23.8 24.5 23.8 29 26.5"
        stroke="#f8fafc"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CivicWordmark({
  compact = false,
  light = false,
}: {
  compact?: boolean;
  light?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <CivicLogoMark className={compact ? 'w-7 h-7' : 'w-8 h-8'} />
      <span
        className={`font-display text-lg font-extrabold tracking-tight ${
          light ? 'text-white' : 'text-[#0f172a] dark:text-[#f8fafc]'
        }`}
      >
        CivicSetu
      </span>
    </span>
  );
}
