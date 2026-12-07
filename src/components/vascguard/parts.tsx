import { HeartPulse, Thermometer } from "lucide-react";
import type { ReactNode } from "react";

import logoUrl from "@/assets/vascguard-logo.png";
import { cn } from "@/lib/utils";

// The VascGuard AI brand logo; shown top-left on every page except the idle robot face.
export function Logo({ className }: { className?: string }): ReactNode {
  return (
    <img
      src={logoUrl}
      alt="VascGuard AI"
      width={369}
      height={240}
      className={cn("h-[clamp(2.75rem,9vmin,4.5rem)] w-auto select-none", className)}
      draggable={false}
    />
  );
}

export function TouchButton({
  children,
  onClick,
  variant = "primary",
  className,
  type = "button",
  disabled = false,
}: {
  children: ReactNode;
  // Not needed for a form's submit button.
  onClick?: () => void;
  variant?: "primary" | "danger" | "ghost";
  className?: string;
  type?: "button" | "submit";
  disabled?: boolean;
}): ReactNode {
  return (
    <button
      type={type === "submit" ? "submit" : "button"}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex min-h-[clamp(3rem,9vmin,4rem)] items-center justify-center gap-[0.6em] rounded-full px-[clamp(1.25rem,4.5vmin,2.5rem)] py-2 text-center text-fluid-lg font-semibold transition-transform select-none active:scale-95 disabled:opacity-50 disabled:active:scale-100",
        variant === "primary" &&
          "bg-brand text-primary-foreground shadow-[0_14px_30px_-10px_var(--brand)]",
        variant === "danger" &&
          "candy bg-pulse text-primary-foreground shadow-[0_14px_30px_-10px_var(--pulse)]",
        variant === "ghost" && "glass text-brand-deep",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function EcgLine({ className }: { className?: string }): ReactNode {
  return (
    <svg viewBox="0 0 300 60" className={cn("text-brand", className)} fill="none" aria-hidden>
      <path
        className="animate-ecg"
        d="M0 30 H80 L95 30 L105 8 L118 52 L128 30 H160 L170 22 L178 30 H300"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function VitalCard({
  side,
  hr,
  temp,
}: {
  side: string;
  hr: number | null;
  temp: number | null;
}): ReactNode {
  return (
    <div className="glass w-full min-w-0 rounded-3xl p-[clamp(0.75rem,2.6vmin,1.25rem)]">
      <div className="mb-[clamp(0.25rem,1.5vmin,0.75rem)] inline-block rounded-full bg-warning px-[clamp(0.6rem,2vmin,1rem)] py-0.5 text-fluid-sm font-semibold text-brand-deep">
        {side}
      </div>
      <div className="flex items-center gap-3">
        <HeartPulse className="size-[clamp(1.6rem,5vmin,2.5rem)] shrink-0 animate-beat text-pulse" />
        <div>
          <div className="text-fluid-xs text-muted-foreground">HR</div>
          <div className="text-fluid-2xl font-bold whitespace-nowrap tabular-nums text-brand-deep">
            {hr === null ? "--" : Math.round(hr)}
            <span className="ml-1 text-fluid-sm font-medium">bpm</span>
          </div>
        </div>
      </div>
      <EcgLine className="my-[clamp(0.125rem,1vmin,0.5rem)] h-[clamp(1.25rem,4vmin,2rem)] w-full" />
      <div className="flex items-center gap-3 border-t border-border pt-[clamp(0.25rem,1.5vmin,0.75rem)]">
        <Thermometer className="size-[clamp(1.6rem,5vmin,2.5rem)] shrink-0 text-pulse" />
        <div>
          <div className="text-fluid-xs text-muted-foreground">Temperature</div>
          <div className="text-fluid-2xl font-bold whitespace-nowrap tabular-nums text-brand-deep">
            {temp === null ? "--" : temp.toFixed(1)}
            <span className="ml-1 text-fluid-sm font-medium">°C</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Ring({
  value,
  total,
  label,
}: {
  value: number;
  total: number;
  label: string;
}): ReactNode {
  const r = 88;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid size-[clamp(8.5rem,30vmin,14rem)] shrink-0 place-items-center">
      <span className="absolute inset-6 animate-ripple rounded-full border-2 border-brand/40" />
      <svg viewBox="0 0 200 200" className="absolute inset-0 -rotate-90">
        <circle cx="100" cy="100" r={r} stroke="var(--muted)" strokeWidth="12" fill="none" />
        <circle
          cx="100"
          cy="100"
          r={r}
          stroke="var(--brand)"
          strokeWidth="12"
          strokeLinecap="round"
          fill="none"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - value / total)}
          className="transition-[stroke-dashoffset] duration-1000 ease-linear"
        />
      </svg>
      <div className="text-center">
        <div className="text-fluid-4xl leading-none font-bold tabular-nums text-brand-deep">
          {value}
        </div>
        <div className="text-fluid-base text-muted-foreground">{label}</div>
      </div>
    </div>
  );
}

// Sized in percentages of its square card, so it scales with the card on every screen. The
// heart and its ECG trace share one SVG so they stay aligned; the glyph is nudged up 0.75 units
// because the heart's visual centre sits below the middle of its 24x24 box.
export function HeartIllustration(): ReactNode {
  return (
    <div className="relative grid size-full place-items-center">
      <span className="absolute size-[66%] animate-ripple rounded-full bg-pulse/15" />
      <span className="absolute size-[54%] rounded-full bg-pulse/10" />
      <span className="absolute size-[42%] rounded-full bg-brand/10" />
      <svg
        viewBox="0 0 24 24"
        className="relative size-[42%] animate-beat drop-shadow-[0_10px_24px_color-mix(in_oklab,var(--pulse)_55%,transparent)]"
        aria-hidden
      >
        <g transform="translate(0 -0.75)">
          <path
            d="M12 21s-7.5-4.6-10-9.4C.4 8.4 2.3 4.5 6 4.5c2.1 0 3.4 1.1 4 2.2.6-1.1 1.9-2.2 4-2.2 3.7 0 5.6 3.9 4 7.1C19.5 16.4 12 21 12 21Z"
            fill="var(--pulse)"
          />
          <polyline
            points="4.2,12 8,12 9.4,9.2 11.4,15.4 13,10.4 14.2,12 19.8,12"
            pathLength={1}
            className="animate-trace"
            fill="none"
            stroke="white"
            strokeWidth={1.3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    </div>
  );
}
