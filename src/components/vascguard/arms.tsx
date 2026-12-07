import { useRouterState } from "@tanstack/react-router";
import { useEffect, useSyncExternalStore } from "react";

import {
  DANCE_ARMS,
  DANCE_STEP_MS,
  getArmState,
  MEASURE_ARMS,
  moveServos,
  poseForPath,
  REST_ARMS,
  sendServos,
  subscribeArmState,
} from "@/lib/servo";
import type { ArmState } from "@/lib/servo";

// Moves the robot's arms to match the screen (see poseForPath): rest on idle/start and most
// screens, the measuring pose on the instructions and measuring screens, and a dance on the
// result screen. Lives in the root layout, so it sees every page change; renders nothing.
export function ArmController(): null {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const pose = poseForPath(path);

  useEffect(() => {
    let dance: number | null = null;
    if (pose === "dance") {
      let step = 0;
      void sendServos(DANCE_ARMS[0] ?? REST_ARMS);
      dance = window.setInterval(() => {
        step = (step + 1) % DANCE_ARMS.length;
        void sendServos(DANCE_ARMS[step] ?? REST_ARMS);
      }, DANCE_STEP_MS);
    } else {
      void moveServos(pose === "measure" ? MEASURE_ARMS : REST_ARMS);
    }
    return () => {
      if (dance !== null) {
        window.clearInterval(dance);
      }
    };
  }, [pose]);

  return null;
}

// What the last arm move is doing ("moving", "moved", …), updated as the board answers.
export function useArmState(): ArmState {
  return useSyncExternalStore(subscribeArmState, getArmState, () => "moving");
}
