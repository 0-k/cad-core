import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_TOOL_BUTTON_DISPLAY,
  TOOL_BUTTON_DISPLAY_KEY,
  isToolButtonDisplay,
  readToolButtonDisplay,
  writeToolButtonDisplay,
} from "./toolButtonDisplay";

describe("toolButtonDisplay", () => {
  afterEach(() => {
    localStorage.removeItem(TOOL_BUTTON_DISPLAY_KEY);
  });

  it("defaults to text and icons", () => {
    expect(DEFAULT_TOOL_BUTTON_DISPLAY).toBe("icons-and-text");
    expect(readToolButtonDisplay()).toBe("icons-and-text");
  });

  it("persists a valid mode and rejects unknown values", () => {
    writeToolButtonDisplay("icons");
    expect(localStorage.getItem(TOOL_BUTTON_DISPLAY_KEY)).toBe("icons");
    expect(readToolButtonDisplay()).toBe("icons");
    writeToolButtonDisplay("text");
    expect(readToolButtonDisplay()).toBe("text");
    localStorage.setItem(TOOL_BUTTON_DISPLAY_KEY, "huge");
    expect(readToolButtonDisplay()).toBe("icons-and-text");
    expect(isToolButtonDisplay("icons-and-text")).toBe(true);
    expect(isToolButtonDisplay("huge")).toBe(false);
  });
});
