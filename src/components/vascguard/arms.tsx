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
import type { ArmAngles, ArmPose, ArmState } from "@/lib/servo";

// The angle a press re-sends for a pose; the dance keeps its own beat.
function holdArms(pose: ArmPose): ArmAngles | null {
  if (pose === "measure") {
    return MEASURE_ARMS;
  }
  if (pose === "rest") {
    return REST_ARMS;
  }
  return null;
}

// Moves the robot's arms to match the screen (see poseForPath): rest on idle/start and most
// screens, the measuring pose on the instructions and measuring screens, and a dance on the
// result screen. The angle is sent on every page change and again on every press (tap/click),
// so the board gets it even if it missed one. Lives in the root layout; renders nothing.
export function ArmController(): null {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const pose = poseForPath(path);

  useEffect(() => {
    let dance: number | null = null;
    const hold = holdArms(pose);
    if (hold === null) {
      let step = 0;
      void sendServos(DANCE_ARMS[0] ?? REST_ARMS);
      dance = window.setInterval(() => {
        step = (step + 1) % DANCE_ARMS.length;
        void sendServos(DANCE_ARMS[step] ?? REST_ARMS);
      }, DANCE_STEP_MS);
    } else {
      void moveServos(hold);
    }
    const onPress = (): void => {
      if (hold !== null) {
        void sendServos(hold);
      }
    };
    window.addEventListener("pointerdown", onPress);
    window.addEventListener("keydown", onPress);
    return () => {
      window.removeEventListener("pointerdown", onPress);
      window.removeEventListener("keydown", onPress);
      if (dance !== null) {
        window.clearInterval(dance);
      }
    };
  }, [path, pose]);

  return null;
}

// What the last arm move is doing ("moving", "moved", …), updated as the board answers.
export function useArmState(): ArmState {
  return useSyncExternalStore(subscribeArmState, getArmState, () => "moving");
}
