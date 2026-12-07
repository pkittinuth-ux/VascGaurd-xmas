import { useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import { MerryChristmas } from "./christmas";
import { Logo } from "./parts";
import { useSession } from "./session";

export const GUIDE_SECONDS = 10;
export const MEASURE_SECONDS = 30;

export function useCountdown(active: boolean, seconds: number, onDone: () => void): number {
  const [left, setLeft] = useState(seconds);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    setLeft(seconds);
    const id = window.setInterval(() => {
      if (!active) {
        return;
      }
      setLeft((v) => {
        if (v <= 1) {
          window.clearInterval(id);
          window.setTimeout(() => {
            done.current();
          }, 0);
          return 0;
        }
        return v - 1;
      });
    }, 1000);
    return (): void => {
      window.clearInterval(id);
    };
  }, [active, seconds]);
  return left;
}

// Drops the sensor link and returns to the robot face.
export function useGoHome(): () => void {
  const { sensor } = useSession();
  const navigate = useNavigate();
  return useCallback((): void => {
    sensor.disconnect();
    void navigate({ to: "/" });
  }, [sensor, navigate]);
}

export function Shell({ children }: { children: ReactNode }): ReactNode {
  const goHome = useGoHome();
  return (
    <div className="safe-pad flex h-full flex-col print:block print:h-auto print:p-0">
      <header className="flex shrink-0 items-center justify-between gap-3 print:hidden">
        {/* Tapping the logo returns to the robot face. */}
        <button
          type="button"
          onClick={goHome}
          aria-label="Back to start"
          className="rounded-xl transition-transform active:scale-95"
        >
          <Logo />
        </button>
        <MerryChristmas className="max-sm:hidden" />
      </header>
      {/* m-auto centres the screen when it fits and lets it scroll (not clip) when it doesn't. */}
      <main className="flex min-h-0 flex-1 animate-rise overflow-y-auto overscroll-contain print:block print:animate-none print:overflow-visible">
        <div className="m-auto w-full py-[clamp(0.5rem,2.5vmin,1.5rem)] print:m-0 print:p-0">
          {children}
        </div>
      </main>
    </div>
  );
}
