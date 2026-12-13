import { describe, expect, it } from "vitest";
import { holeLabel, holedMessage, moveOnPrompt } from "../src/render/hud";

describe("holed message", () => {
  it("names the stroke count, with a special line for an ace", () => {
    expect(holedMessage(3)).toBe("Holed in 3!");
    expect(holedMessage(1)).toBe("Hole in one!");
  });
});

describe("hole label and move-on prompt", () => {
  it("shows the hole number and par", () => {
    expect(holeLabel(1, 3)).toBe("Hole 1 \u00b7 Par 3");
  });

  it("names the next hole", () => {
    expect(moveOnPrompt(2)).toBe("Click for hole 2");
  });
});
