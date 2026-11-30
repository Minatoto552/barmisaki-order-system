/**
 * Bar Misaki wordmark: light geometric lowercase with wide spacing and a slash.
 * It is the venue's own mark, set in Jost; no third-party logo artwork is used.
 */
export const Logo = ({ className = "" }: { className?: string }) => (
  <span className={`logo ${className}`.trim()} aria-label="Bar Misaki" role="img">
    <span aria-hidden="true">bar</span>
    <span className="logo-slash" aria-hidden="true">
      /
    </span>
    <span aria-hidden="true">misaki</span>
  </span>
);
