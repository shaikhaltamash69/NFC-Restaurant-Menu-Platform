/**
 * TapMenu Logo
 * SVG lockup with NFC wave icon + "TapMenu" wordmark
 */

interface TapMenuLogoProps {
  className?: string;
  iconOnly?: boolean;
  size?: "sm" | "md" | "lg";
}

export function TapMenuLogo({ className = "", iconOnly = false, size = "md" }: TapMenuLogoProps) {
  const heights = {
    sm: 24,
    md: 32,
    lg: 48,
  };
  
  const height = heights[size];
  const width = iconOnly ? height : height * 4; // Logo is roughly 4:1 ratio
  
  if (iconOnly) {
    return (
      <svg
        width={width}
        height={height}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-label="TapMenu"
      >
        <title>TapMenu</title>
        {/* NFC/Tap wave icon */}
        <circle cx="16" cy="16" r="4" fill="currentColor" />
        <circle cx="16" cy="16" r="8" stroke="currentColor" strokeWidth="2" opacity="0.6" fill="none" />
        <circle cx="16" cy="16" r="12" stroke="currentColor" strokeWidth="1.5" opacity="0.3" fill="none" />
        <path
          d="M24 8C27.3 11.3 27.3 16.7 24 20"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.5"
        />
        <path
          d="M8 8C4.7 11.3 4.7 16.7 8 20"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.5"
        />
      </svg>
    );
  }
  
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 400 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="TapMenu"
    >
      <title>TapMenu</title>
      {/* Icon */}
      <g transform="translate(10, 10)">
        <circle cx="40" cy="40" r="10" fill="currentColor" />
        <circle cx="40" cy="40" r="20" stroke="currentColor" strokeWidth="4" opacity="0.6" fill="none" />
        <circle cx="40" cy="40" r="30" stroke="currentColor" strokeWidth="3" opacity="0.3" fill="none" />
        <path
          d="M60 20C67.5 27.5 67.5 42.5 60 50"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
          opacity="0.5"
        />
        <path
          d="M20 20C12.5 27.5 12.5 42.5 20 50"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
          opacity="0.5"
        />
      </g>
      
      {/* Wordmark: TapMenu */}
      <text
        x="110"
        y="62"
        fontSize="48"
        fontWeight="700"
        fill="currentColor"
        fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
        letterSpacing="-0.02em"
      >
        TapMenu
      </text>
    </svg>
  );
}

/**
 * Animated tap ripple effect for hero section
 */
export function TapRipple({ className = "" }: { className?: string }) {
  return (
    <svg
      width="80"
      height="80"
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <style>
        {`
          @keyframes ripple {
            0% {
              transform: scale(0);
              opacity: 1;
            }
            100% {
              transform: scale(1);
              opacity: 0;
            }
          }
          
          @media (prefers-reduced-motion: reduce) {
            @keyframes ripple {
              0%, 100% {
                transform: scale(1);
                opacity: 0.3;
              }
            }
          }
          
          .ripple-1 {
            animation: ripple 2s ease-out infinite;
          }
          
          .ripple-2 {
            animation: ripple 2s ease-out infinite;
            animation-delay: 0.5s;
          }
          
          .ripple-3 {
            animation: ripple 2s ease-out infinite;
            animation-delay: 1s;
          }
        `}
      </style>
      
      <circle cx="40" cy="40" r="8" fill="currentColor" />
      <circle cx="40" cy="40" r="30" stroke="currentColor" strokeWidth="2" className="ripple-1" />
      <circle cx="40" cy="40" r="30" stroke="currentColor" strokeWidth="2" className="ripple-2" />
      <circle cx="40" cy="40" r="30" stroke="currentColor" strokeWidth="2" className="ripple-3" />
    </svg>
  );
}
