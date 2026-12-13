import { describe, expect, it } from "vitest";
import { holedMessage } from "../src/render/hud";

describe("holed message", () => {
  it("names the stroke count, with a special line for an ace", () => {
    expect(holedMessage(3)).toBe("Holed in 3!");
    expect(holedMessage(1)).toBe("Hole in one!");
  });
});
