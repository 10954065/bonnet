import { brand } from "@/config/brand";

/**
 * The app icon: a satin bonnet (crown, ruffle and band) on the night colour.
 * Drawn as shapes so it renders without loading fonts. `inset` shrinks the
 * mark for maskable icons, whose outer edge may be cropped by the launcher.
 */
export function IconArt({ inset = 0 }: { inset?: number }) {
  const { night, champagne, gold, cream } = brand.colors;
  const scale = 1 - inset;
  const offset = (512 * inset) / 2;
  // Scalloped ruffle between the crown and the band.
  const lobes = 10;
  const left = 82;
  const width = 348;
  const lobe = width / lobes;
  const radius = lobe / 2;
  // Rounded lobes hang below the crown; the shape closes along its top edge.
  let ruffle = `M ${left} 318`;
  for (let i = 1; i <= lobes; i += 1) {
    ruffle += ` A ${radius} ${radius * 1.15} 0 0 0 ${left + i * lobe} 318`;
  }
  ruffle += ` L ${left + width - 8} 300 L ${left + 8} 300 Z`;

  return (
    <div style={{ width: "100%", height: "100%", display: "flex", background: night }}>
      <svg width="100%" height="100%" viewBox="0 0 512 512">
        <defs>
          <linearGradient id="satin" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={cream} />
            <stop offset="0.55" stopColor={champagne} />
            <stop offset="1" stopColor={gold} />
          </linearGradient>
        </defs>
        <g transform={`translate(${offset} ${offset}) scale(${scale})`}>
          <rect x="108" y="334" width="296" height="58" rx="12" fill={gold} />
          <path d="M 162 368 C 184 344 200 384 222 360 C 238 344 252 380 274 358 C 290 344 304 374 326 356 C 334 350 342 354 350 360" stroke={cream} strokeWidth="6" strokeLinecap="round" fill="none" />
          <path d="M 100 310 C 100 176 178 116 256 116 C 334 116 412 176 412 310 Z" fill="url(#satin)" />
          <path d="M 150 214 C 172 170 214 146 258 144" stroke={cream} strokeOpacity="0.75" strokeWidth="10" strokeLinecap="round" fill="none" />
          <path d={ruffle} fill={champagne} stroke={gold} strokeOpacity="0.45" strokeWidth="3" strokeLinejoin="round" />
        </g>
      </svg>
    </div>
  );
}
