import { Snowflake, TreePine } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import { cn } from "@/lib/utils";

// Christmas decorations for the robot screen. All are decorative (aria-hidden), ignore taps,
// stay off the printed receipt, and the moving ones stop for people who ask for less motion.

interface Flake {
  id: number;
  // Across the screen, in %.
  left: number;
  // Dot size in rem (the ❄ glyphs are drawn a bit larger).
  size: number;
  // Seconds to fall the whole screen, and to sway once side to side.
  fall: number;
  sway: number;
  // Negative, so the snow is already falling when the page opens.
  delay: number;
  glyph: boolean;
}

// Fixed (not random) so the server and the browser draw the same snow.
const FLAKES: ReadonlyArray<Flake> = Array.from({ length: 36 }, (_, i) => ({
  id: i,
  left: (i * 37 + 11) % 100,
  size: 0.3 + ((i * 7) % 6) * 0.1,
  fall: 9 + ((i * 5) % 8),
  sway: 2.5 + ((i * 3) % 4),
  delay: -((i * 13) % 17),
  glyph: i % 4 === 0,
}));

export function Snowfall(): ReactNode {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden motion-reduce:hidden print:hidden"
    >
      {FLAKES.map((f) => (
        <span
          key={f.id}
          className="absolute top-0 animate-snow-fall"
          style={{
            left: `${f.left}%`,
            animationDuration: `${f.fall}s`,
            animationDelay: `${f.delay}s`,
          }}
        >
          <span
            className="block animate-snow-sway text-snow opacity-90 drop-shadow-[0_0_2px_color-mix(in_oklab,var(--brand-deep)_55%,transparent)]"
            style={{ animationDuration: `${f.sway}s` }}
          >
            {f.glyph ? (
              <Snowflake style={{ width: `${f.size * 2.2}rem`, height: `${f.size * 2.2}rem` }} />
            ) : (
              <span
                className="block rounded-full bg-snow"
                style={{ width: `${f.size}rem`, height: `${f.size}rem` }}
              />
            )}
          </span>
        </span>
      ))}
    </div>
  );
}

const BULB_COLORS: ReadonlyArray<string> = [
  "var(--pulse)",
  "var(--gold)",
  "var(--brand)",
  "oklch(0.68 0.14 240)",
];
const BULBS = 14;
// The wire dips between hooks; bulbs hang from the lowest point of each dip.
const WIRE_PATH = `M0 4 ${Array.from({ length: BULBS }, (_, i) => `Q ${i * 100 + 50} 30 ${(i + 1) * 100} 4`).join(" ")}`;

interface Bulb {
  id: number;
  color: string;
}

const BULB_LIST: ReadonlyArray<Bulb> = Array.from({ length: BULBS }, (_, i) => ({
  id: i,
  color: BULB_COLORS[i % BULB_COLORS.length] ?? "var(--gold)",
}));

// A string of twinkling Christmas lights along the top of the screen.
export function Garland(): ReactNode {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 z-30 h-[clamp(1.6rem,4.8vmin,2.6rem)] print:hidden"
    >
      <svg
        viewBox={`0 0 ${BULBS * 100} 40`}
        preserveAspectRatio="none"
        className="absolute inset-0 size-full"
      >
        <path
          d={WIRE_PATH}
          fill="none"
          stroke="color-mix(in oklab, var(--brand-deep) 75%, transparent)"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {BULB_LIST.map((b) => (
        <span
          key={b.id}
          className="absolute flex -translate-x-1/2 flex-col items-center"
          style={{ left: `${((b.id + 0.5) / BULBS) * 100}%`, top: "38%" }}
        >
          <span className="block h-[clamp(0.25rem,0.8vmin,0.4rem)] w-[clamp(0.3rem,0.9vmin,0.45rem)] rounded-sm bg-brand-deep" />
          <span
            className="block h-[clamp(0.75rem,2.2vmin,1.15rem)] w-[clamp(0.5rem,1.5vmin,0.8rem)] animate-twinkle rounded-[50%_50%_50%_50%/60%_60%_40%_40%]"
            style={{
              background: b.color,
              boxShadow: `0 0 10px 2px ${b.color}`,
              animationDelay: `${-((b.id * 0.37) % 1.6)}s`,
            }}
          />
        </span>
      ))}
    </div>
  );
}

interface DecorationProps {
  className?: string;
}

// A Santa hat for the robot's resting face.
export function SantaHat({ className }: DecorationProps): ReactNode {
  return (
    <svg viewBox="0 0 120 90" aria-hidden className={cn("animate-bob", className)}>
      <path d="M14 70 C 28 32, 58 6, 98 18 C 88 30, 84 50, 96 70 Z" fill="var(--pulse)" />
      <path
        d="M30 62 C 40 36, 62 18, 88 20"
        fill="none"
        stroke="color-mix(in oklab, white 25%, transparent)"
        strokeWidth={4}
        strokeLinecap="round"
      />
      <rect x={4} y={62} width={104} height={22} rx={11} fill="var(--snow)" />
      <circle cx={102} cy={20} r={11} fill="var(--snow)" />
    </svg>
  );
}

// A sprig of holly: two leaves and three berries.
export function Holly({ className }: DecorationProps): ReactNode {
  const leaf =
    "M32 22 C 26 12, 14 6, 2 10 C 6 13, 5 17, 9 19 C 8 23, 12 25, 16 24 C 18 28, 24 28, 32 22 Z";
  return (
    <svg viewBox="0 0 64 40" aria-hidden className={className}>
      <path d={leaf} fill="var(--brand)" />
      <path d={leaf} fill="var(--brand-deep)" transform="translate(64 0) scale(-1 1)" />
      <path
        d="M32 22 L6 11 M32 22 L58 11"
        stroke="color-mix(in oklab, white 30%, transparent)"
        strokeWidth={1}
      />
      <circle cx={28} cy={23} r={4.2} fill="var(--pulse)" />
      <circle cx={36} cy={23} r={4.2} fill="var(--pulse)" />
      <circle cx={32} cy={29} r={4.2} fill="var(--pulse)" />
      <circle cx={27} cy={21.8} r={1.2} fill="white" opacity={0.7} />
      <circle cx={35} cy={21.8} r={1.2} fill="white" opacity={0.7} />
    </svg>
  );
}

interface Bauble {
  id: number;
  // Across the card, in %; string length in vmin.
  left: number;
  drop: number;
  color: string;
}

const BAUBLES: ReadonlyArray<Bauble> = [
  { id: 0, left: 14, drop: 6, color: "var(--pulse)" },
  { id: 1, left: 28, drop: 11, color: "var(--gold)" },
  { id: 2, left: 76, drop: 9, color: "var(--brand)" },
  { id: 3, left: 88, drop: 4.5, color: "var(--gold)" },
];

// Christmas baubles hanging from the top edge of a card.
export function Ornaments(): ReactNode {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {BAUBLES.map((b) => {
        const style: CSSProperties = { left: `${b.left}%` };
        return (
          <span
            key={b.id}
            className="absolute top-0 flex -translate-x-1/2 flex-col items-center"
            style={style}
          >
            <span className="block w-px bg-gold" style={{ height: `${b.drop}vmin` }} />
            <span className="block h-[clamp(0.3rem,1vmin,0.5rem)] w-[clamp(0.45rem,1.4vmin,0.7rem)] rounded-t-sm bg-gold" />
            <span
              className="block size-[clamp(1.25rem,4.4vmin,2.4rem)] rounded-full shadow-[inset_-4px_-6px_10px_rgb(0_0_0/0.18)]"
              style={{
                background: `radial-gradient(circle at 32% 30%, white 0 8%, ${b.color} 30%)`,
              }}
            />
          </span>
        );
      })}
    </div>
  );
}

// "Merry Christmas" badge for the top-right of each screen.
export function MerryChristmas({ className }: DecorationProps): ReactNode {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full bg-brand-deep px-[clamp(0.75rem,2.5vmin,1.25rem)] py-1 font-festive text-fluid-lg font-bold text-gold shadow-[0_10px_24px_-12px_var(--brand-deep)]",
        className,
      )}
    >
      <TreePine className="size-[1.2em] text-brand" />
      Merry Christmas
    </span>
  );
}
