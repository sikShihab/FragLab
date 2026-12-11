interface IconProps {
  className?: string;
}

export function FragAskDropIcon({ className = 'h-5 w-5' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M10.5 3.5C10.5 3.5 5 10.1 5 14.3a5.5 5.5 0 0 0 11 0c0-4.2-5.5-10.8-5.5-10.8Z" />
      <path d="M8.5 14.5a2 2 0 0 0 2 2" />
      <path d="M18.5 3.5v4" />
      <path d="M16.5 5.5h4" />
    </svg>
  );
}

export function CompareBottlesIcon({ className = 'h-5 w-5' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect x="5" y="3.5" width="3" height="2.5" rx="0.5" />
      <rect x="3.5" y="7.5" width="6" height="12.5" rx="1" />
      <path d="M3.5 11.5h6" />
      <rect x="16" y="3.5" width="3" height="2.5" rx="0.5" />
      <rect x="14.5" y="7.5" width="6" height="12.5" rx="1" />
      <path d="M14.5 11.5h6" />
    </svg>
  );
}

export function ShelfBottleIcon({ className = 'h-5 w-5' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect x="10" y="3" width="4" height="2.5" rx="0.5" />
      <rect x="7.5" y="6.5" width="9" height="10.5" rx="1.2" />
      <path d="M10 11h4" />
      <path d="M3 20.5h18" />
    </svg>
  );
}

export function NotePyramidIcon({ className = 'h-5 w-5' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 3.5 3 20h18L12 3.5Z" />
      <path d="M8.7 9.5h6.6" />
      <path d="M5.9 14.8h12.2" />
    </svg>
  );
}
