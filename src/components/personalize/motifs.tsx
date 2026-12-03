import type { MotifId } from "@/lib/personalization/options";

/** Five-point star centred in a 100 × 100 box. */
const STAR_POINTS = Array.from({ length: 10 }, (_, index) => {
  const radius = index % 2 === 0 ? 48 : 20;
  const angle = (Math.PI / 5) * index - Math.PI / 2;
  return `${(50 + radius * Math.cos(angle)).toFixed(1)},${(52 + radius * Math.sin(angle)).toFixed(1)}`;
}).join(" ");

const PETALS = [0, 72, 144, 216, 288];

/**
 * Motifs drawn in a 100 × 100 box. `fill` is the lettering colour;
 * `detail` (the band colour) cuts fine lines into the shape like stitching.
 */
export function MotifShape({ motif, fill, detail }: { motif: Exclude<MotifId, "none">; fill: string; detail: string }) {
  switch (motif) {
    case "butterfly":
      return (
        <g>
          <path d="M48 48 C 36 16, 6 4, 5 26 C 4 44, 26 51, 48 51 Z" fill={fill} />
          <path d="M48 54 C 28 55, 10 68, 17 82 C 24 95, 43 80, 48 58 Z" fill={fill} />
          <path d="M52 48 C 64 16, 94 4, 95 26 C 96 44, 74 51, 52 51 Z" fill={fill} />
          <path d="M52 54 C 72 55, 90 68, 83 82 C 76 95, 57 80, 52 58 Z" fill={fill} />
          <path d="M44 44 C 34 30, 20 20, 13 25 M44 49 C 32 46, 20 42, 12 36 M44 60 C 34 64, 26 72, 23 80" fill="none" stroke={detail} strokeWidth="1.8" strokeOpacity="0.75" strokeLinecap="round" />
          <path d="M56 44 C 66 30, 80 20, 87 25 M56 49 C 68 46, 80 42, 88 36 M56 60 C 66 64, 74 72, 77 80" fill="none" stroke={detail} strokeWidth="1.8" strokeOpacity="0.75" strokeLinecap="round" />
          <ellipse cx="50" cy="54" rx="3.2" ry="21" fill={fill} />
          <path d="M49 35 Q 44 20 37 15 M51 35 Q 56 20 63 15" fill="none" stroke={fill} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="37" cy="15" r="2.6" fill={fill} />
          <circle cx="63" cy="15" r="2.6" fill={fill} />
        </g>
      );
    case "heart":
      return (
        <g>
          <path d="M50 88 C 20 66, 4 48, 4 31 C 4 15, 16 5, 30 5 C 40 5, 47 11, 50 18 C 53 11, 60 5, 70 5 C 84 5, 96 15, 96 31 C 96 48, 80 66, 50 88 Z" fill={fill} />
          <path d="M28 18 C 20 20, 15 26, 15 33" fill="none" stroke={detail} strokeOpacity="0.5" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      );
    case "crown":
      return (
        <g>
          <path d="M10 76 L5 28 L29 50 L50 14 L71 50 L95 28 L90 76 Z" fill={fill} />
          <rect x="10" y="80" width="80" height="9" rx="2" fill={fill} />
          <circle cx="5" cy="25" r="5" fill={fill} />
          <circle cx="50" cy="10" r="5.5" fill={fill} />
          <circle cx="95" cy="25" r="5" fill={fill} />
          <circle cx="50" cy="60" r="5" fill={detail} fillOpacity="0.7" />
          <circle cx="30" cy="64" r="3.5" fill={detail} fillOpacity="0.6" />
          <circle cx="70" cy="64" r="3.5" fill={detail} fillOpacity="0.6" />
        </g>
      );
    case "star":
      return <polygon points={STAR_POINTS} fill={fill} />;
    case "flower":
      return (
        <g>
          {PETALS.map((angle) => (
            <ellipse key={angle} cx="50" cy="27" rx="15" ry="24" fill={fill} transform={`rotate(${angle} 50 52)`} />
          ))}
          <circle cx="50" cy="52" r="11" fill={detail} />
          <circle cx="50" cy="52" r="6" fill={fill} />
        </g>
      );
  }
}
