import { createFileRoute, useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { SantaHat } from "@/components/vascguard/christmas";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "VascGuard AI — Robot screen" }] }),
  component: IdlePage,
});

// The robot's resting face: tap anywhere to begin.
function IdlePage(): ReactNode {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => {
        void navigate({ to: "/intro" });
      }}
      className="relative flex size-full flex-col items-center justify-center overflow-hidden bg-[radial-gradient(70%_60%_at_50%_35%,color-mix(in_oklab,var(--brand)_35%,var(--brand-deep)),var(--brand-deep))]"
    >
      <SantaHat className="mb-[2vmin] w-[clamp(7rem,30vmin,18rem)] -rotate-6" />
      <div className="flex justify-center gap-[clamp(3rem,16vmin,11rem)]">
        {[0, 1].map((i) => (
          <svg
            key={i}
            viewBox="0 0 100 60"
            className="w-[clamp(5rem,24vmin,16rem)] animate-blink text-gold drop-shadow-[0_0_24px_var(--gold)]"
          >
            <path
              d="M10 50 Q50 0 90 50"
              stroke="currentColor"
              strokeWidth="12"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        ))}
      </div>
      <div className="mt-[5vmin] flex w-[clamp(11rem,54vmin,36rem)] justify-between px-[2vmin]">
        <span className="h-[clamp(0.75rem,2.4vmin,1rem)] w-[clamp(2.5rem,9vmin,3.5rem)] rounded-full bg-pulse/50 blur-sm" />
        <span className="h-[clamp(0.75rem,2.4vmin,1rem)] w-[clamp(2.5rem,9vmin,3.5rem)] rounded-full bg-pulse/50 blur-sm" />
      </div>
      <svg viewBox="0 0 100 30" className="mt-2 w-[clamp(3rem,13vmin,8rem)] text-gold">
        <path
          d="M10 5 Q50 40 90 5"
          stroke="currentColor"
          strokeWidth="9"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
      <p className="mt-[5vmin] font-festive text-fluid-4xl font-bold text-gold drop-shadow-[0_0_18px_color-mix(in_oklab,var(--gold)_50%,transparent)]">
        Merry Christmas
      </p>
      <p className="mt-[2vmin] animate-pulse px-6 text-fluid-xl text-primary-foreground/75">
        Tap the screen to start
      </p>
      {/* Snow piled along the bottom of the screen. */}
      <svg
        viewBox="0 0 1200 80"
        preserveAspectRatio="none"
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-[clamp(2.5rem,9vmin,5rem)] w-full"
      >
        <path
          d="M0 40 C 150 10, 300 60, 450 34 S 750 8, 900 36 S 1100 22, 1200 30 V 80 H 0 Z"
          fill="var(--snow)"
        />
      </svg>
    </button>
  );
}
