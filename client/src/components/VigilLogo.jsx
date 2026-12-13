/**
 * Custom geometric monochrome mark for Vigil: faceted V-node inside a crisp squircle frame.
 */
export function VigilLogo({ className = 'h-8 w-8' }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="0.75"
        y="0.75"
        width="34.5"
        height="34.5"
        rx="9.5"
        fill="url(#vigil-surface)"
        stroke="white"
        strokeOpacity="0.18"
        strokeWidth="1.2"
      />
      <path
        d="M9.75 11.5L18 25.75L26.25 11.5"
        stroke="white"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M13.5 11.5L18 19.25L22.5 11.5"
        stroke="white"
        strokeOpacity="0.35"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="11.25" r="2.1" fill="white" />
      <defs>
        <linearGradient
          id="vigil-surface"
          x1="18"
          y1="0"
          x2="18"
          y2="36"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#1B1B1F" />
          <stop offset="1" stopColor="#070708" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export default VigilLogo;
