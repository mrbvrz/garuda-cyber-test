/** Fallback editorial SVG artwork for articles without a custom header image. */
export function FallbackCoverArtwork({ variant }: { variant: string | number }) {
  const numericVariant =
    typeof variant === "number"
      ? variant
      : Array.from(variant).reduce(
          (sum, char) => sum + char.charCodeAt(0),
          0,
        );
  const gridPattern = (
    <g stroke="#FFFFFF" strokeOpacity="0.06" strokeWidth="1">
      <line x1="80" y1="0" x2="80" y2="400" />
      <line x1="160" y1="0" x2="160" y2="400" />
      <line x1="240" y1="0" x2="240" y2="400" />
      <line x1="320" y1="0" x2="320" y2="400" />
      <line x1="400" y1="0" x2="400" y2="400" />
      <line x1="480" y1="0" x2="480" y2="400" />
      <line x1="560" y1="0" x2="560" y2="400" />
      <line x1="0" y1="80" x2="640" y2="80" />
      <line x1="0" y1="160" x2="640" y2="160" />
      <line x1="0" y1="240" x2="640" y2="240" />
      <line x1="0" y1="320" x2="640" y2="320" />
    </g>
  );

  switch (numericVariant % 5) {
    case 0:
      return (
        <svg
          viewBox="0 0 640 400"
          className="h-full w-full bg-[#121110] transition-transform duration-300 group-hover:scale-[1.02]"
          aria-hidden="true"
        >
          <rect width="640" height="400" fill="#121110" />
          {gridPattern}
          <circle cx="480" cy="120" r="130" fill="#D96B27" fillOpacity="0.14" />
          <rect
            x="96"
            y="72"
            width="448"
            height="256"
            rx="16"
            fill="#1B1917"
            stroke="#FFFFFF"
            strokeOpacity="0.14"
          />
          <polyline
            points="126,258 214,202 292,226 394,132 510,164"
            fill="none"
            stroke="#D96B27"
            strokeWidth="3"
          />
          <circle cx="214" cy="202" r="6" fill="#FAF8F5" />
          <circle
            cx="394"
            cy="132"
            r="7"
            fill="#D96B27"
            stroke="#FAF8F5"
            strokeWidth="2"
          />
          <circle cx="510" cy="164" r="6" fill="#5E9EA0" />
        </svg>
      );
    case 1:
      return (
        <svg
          viewBox="0 0 640 400"
          className="h-full w-full bg-[#101214] transition-transform duration-300 group-hover:scale-[1.02]"
          aria-hidden="true"
        >
          <rect width="640" height="400" fill="#101214" />
          {gridPattern}
          <circle
            cx="320"
            cy="200"
            r="144"
            fill="none"
            stroke="#5E9EA0"
            strokeOpacity="0.28"
            strokeDasharray="6 6"
          />
          <circle
            cx="320"
            cy="200"
            r="96"
            fill="none"
            stroke="#D96B27"
            strokeOpacity="0.55"
            strokeWidth="1.5"
          />
          <circle cx="320" cy="200" r="12" fill="#D96B27" />
          <circle cx="396" cy="138" r="8" fill="#5E9EA0" />
        </svg>
      );
    case 2:
      return (
        <svg
          viewBox="0 0 640 400"
          className="h-full w-full bg-[#141210] transition-transform duration-300 group-hover:scale-[1.02]"
          aria-hidden="true"
        >
          <rect width="640" height="400" fill="#141210" />
          {gridPattern}
          <polygon
            points="320,76 470,156 320,236 170,156"
            fill="#1E1B18"
            stroke="#D96B27"
            strokeOpacity="0.6"
            strokeWidth="1.5"
          />
          <polygon
            points="320,136 470,216 320,296 170,216"
            fill="#1B1917"
            fillOpacity="0.85"
            stroke="#FFFFFF"
            strokeOpacity="0.18"
          />
          <circle cx="320" cy="156" r="10" fill="#D96B27" />
        </svg>
      );
    case 3:
      return (
        <svg
          viewBox="0 0 640 400"
          className="h-full w-full bg-[#111314] transition-transform duration-300 group-hover:scale-[1.02]"
          aria-hidden="true"
        >
          <rect width="640" height="400" fill="#111314" />
          {gridPattern}
          <rect
            x="116"
            y="88"
            width="176"
            height="92"
            rx="12"
            fill="#1A1D1F"
            stroke="#5E9EA0"
            strokeOpacity="0.55"
          />
          <rect
            x="348"
            y="88"
            width="176"
            height="92"
            rx="12"
            fill="#1A1D1F"
            stroke="#FFFFFF"
            strokeOpacity="0.16"
          />
          <rect
            x="232"
            y="230"
            width="176"
            height="86"
            rx="12"
            fill="#1A1D1F"
            stroke="#D96B27"
            strokeOpacity="0.7"
          />
        </svg>
      );
    default:
      return (
        <svg
          viewBox="0 0 640 400"
          className="h-full w-full bg-[#131110] transition-transform duration-300 group-hover:scale-[1.02]"
          aria-hidden="true"
        >
          <rect width="640" height="400" fill="#131110" />
          {gridPattern}
          <rect x="104" y="218" width="44" height="94" rx="6" fill="#2A2623" />
          <rect x="174" y="176" width="44" height="136" rx="6" fill="#37322E" />
          <rect
            x="244"
            y="138"
            width="44"
            height="174"
            rx="6"
            fill="#5E9EA0"
            fillOpacity="0.75"
          />
          <rect
            x="384"
            y="112"
            width="44"
            height="200"
            rx="6"
            fill="#D96B27"
            fillOpacity="0.9"
          />
        </svg>
      );
  }
}
