export function QueueLensMark({ className = 'h-6 w-6', ...props }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {/* Optical viewfinder frame */}
      <rect
        x="2.25"
        y="2.25"
        width="19.5"
        height="19.5"
        rx="5.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeOpacity="0.24"
      />
      {/* Staggered queued execution bars */}
      <rect x="6" y="7" width="8.5" height="2.2" rx="1.1" fill="currentColor" />
      <rect
        x="6"
        y="10.9"
        width="5.2"
        height="2.2"
        rx="1.1"
        fill="currentColor"
        fillOpacity="0.65"
      />
      <rect
        x="6"
        y="14.8"
        width="7.2"
        height="2.2"
        rx="1.1"
        fill="currentColor"
        fillOpacity="0.38"
      />
      {/* Inspection lens aperture */}
      <circle
        cx="15.8"
        cy="13.4"
        r="3.2"
        fill="var(--surface)"
        stroke="var(--accent)"
        strokeWidth="1.75"
      />
      <circle cx="15.8" cy="13.4" r="1.2" fill="var(--accent)" />
    </svg>
  );
}
