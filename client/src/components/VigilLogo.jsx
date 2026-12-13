/**
 * Architectural monochrome mark for Vigil: two precision-cut geometric strokes
 * forming an asymmetric V relay glyph with a diagonal negative-space channel.
 */
export function VigilLogo({ className = 'h-8 w-8' }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Incoming signal stroke (descending left bar, diagonally cut parallel to relay) */}
      <path d="M4 6H9L14.5 17L12 22L4 6Z" fill="currentColor" />
      {/* Outbound relay stroke (continuous ascending right bar) */}
      <path d="M23 6H28L18 26H13L23 6Z" fill="currentColor" />
    </svg>
  );
}

export default VigilLogo;
