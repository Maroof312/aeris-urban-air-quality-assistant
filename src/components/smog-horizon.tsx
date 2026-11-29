/*
 * Smog Horizon: a decorative skyline that disappears into haze as the air gets
 * worse, so the number on the page has something you can feel. Three depth
 * layers fade out one after another; the sun dims and sinks into the haze.
 * Purely visual (aria-hidden); the text on the page carries the information.
 */
import type { CSSProperties } from "react";

/* Deterministic building shapes: x, width, height (in a 1200 x 220 box). */
const FAR = [
  [0, 70, 90], [70, 50, 130], [120, 60, 100], [180, 40, 150], [220, 80, 110],
  [300, 50, 140], [350, 70, 95], [420, 60, 160], [480, 50, 120], [530, 90, 105],
  [620, 50, 150], [670, 70, 115], [740, 60, 135], [800, 50, 100], [850, 80, 145],
  [930, 60, 110], [990, 50, 130], [1040, 70, 100], [1110, 90, 125],
] as const;
const MID = [
  [20, 60, 120], [90, 50, 170], [150, 70, 140], [240, 45, 190], [300, 80, 130],
  [400, 55, 175], [470, 65, 125], [560, 50, 200], [620, 75, 150], [720, 55, 180],
  [790, 70, 135], [880, 50, 190], [940, 80, 145], [1040, 60, 170], [1110, 70, 130],
] as const;
const NEAR = [
  [-10, 90, 120], [100, 70, 95], [190, 60, 150], [270, 100, 105], [390, 70, 165],
  [480, 90, 110], [590, 60, 140], [670, 100, 100], [790, 70, 155], [880, 90, 115],
  [990, 70, 145], [1080, 130, 105],
] as const;

type Rect = readonly [number, number, number];

function Layer({ rects, className }: { rects: readonly Rect[]; className: string }) {
  return (
    <g className={className}>
      {rects.map(([x, w, h]) => (
        <rect key={`${x}-${w}`} x={x} y={220 - h} width={w} height={h} rx={2} />
      ))}
    </g>
  );
}

/** band: 0 (good) to 5 (hazardous). */
export function SmogHorizon({ band }: { band: number }) {
  const b = Math.max(0, Math.min(5, Math.round(band)));
  return (
    <svg
      className={`horizon h${b}`}
      style={{ "--b": b } as CSSProperties}
      viewBox="0 0 1200 220"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      <circle className="hz-sun" cx="930" cy="70" r="34" />
      <Layer rects={FAR} className="hz-far" />
      <rect className="hz-haze hz-haze-1" x="0" y="40" width="1200" height="180" />
      <Layer rects={MID} className="hz-mid" />
      <rect className="hz-haze hz-haze-2" x="0" y="90" width="1200" height="130" />
      <Layer rects={NEAR} className="hz-near" />
    </svg>
  );
}

/** Plain-words visibility caption that matches what the skyline shows. */
export function visibilityCaption(band: number): string {
  if (band <= 0) return "Crisp air: you can see the whole skyline.";
  if (band === 1) return "Slight haze: distant towers look softer.";
  if (band === 2) return "Hazy: the far skyline is fading.";
  if (band === 3) return "Smoggy: only nearby buildings stay clear.";
  if (band === 4) return "Thick smog: the far and middle skyline are gone.";
  return "Hazardous: even nearby buildings blur out.";
}
