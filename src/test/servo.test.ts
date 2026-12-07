import { describe, expect, it } from "vitest";

import { hasArrived, MEASURE_ARMS, parseServoStatus, poseForPath, servoCommand } from "@/lib/servo";

const TEST_ARMS = MEASURE_ARMS;

// Parses a status message the way the page does, then checks it against 90° on both arms.
function arrived(message: string): boolean {
  const report = parseServoStatus(message);
  return report !== null && hasArrived(report, TEST_ARMS);
}

// A status message from the dual-servo code.
function dualStatus(deg: number, target: number, moving: boolean): string {
  return JSON.stringify({
    device: "ESP32_DualServo",
    servo1_cmd_deg: deg,
    servo2_cmd_deg: deg,
    target_angle: target,
    moving,
    enabled: true,
  });
}

describe("arm pose for each screen", () => {
  it("rests on idle, start and other screens, measures on guide/measuring, dances on result", () => {
    expect(poseForPath("/")).toBe("rest");
    expect(poseForPath("/intro")).toBe("rest");
    expect(poseForPath("/print")).toBe("rest");
    expect(poseForPath("/guide")).toBe("measure");
    expect(poseForPath("/measuring")).toBe("measure");
    expect(poseForPath("/result")).toBe("dance");
  });
});

describe("servo command", () => {
  it("sends 90 to both arms, and angle 90 for the dual-servo code", () => {
    expect(JSON.parse(servoCommand(TEST_ARMS))).toEqual({ angle: 90, left: 90, right: 90 });
  });
});

describe("servo status", () => {
  it("accepts esp32-servo-code's status once both arms are there", () => {
    expect(arrived('{"state":"online","left":90,"right":90}')).toBe(true);
    expect(arrived('{"state":"online","left":200,"right":90}')).toBe(false);
  });

  it("accepts the dual-servo code's status once it has stopped at the angle", () => {
    expect(arrived(dualStatus(90, 90, false))).toBe(true);
    expect(arrived(dualStatus(95, 90, true))).toBe(false);
    expect(arrived(dualStatus(45, 45, false))).toBe(false);
  });

  it("ignores the offline message and anything else", () => {
    expect(arrived('{"state":"offline"}')).toBe(false);
    expect(arrived("80")).toBe(false);
    expect(arrived("not json")).toBe(false);
  });
});
