import { afterEach, describe, expect, it } from "vitest";
import { getMessages, registerExtraMessages, resetExtraMessages } from "./messages";

describe("registerExtraMessages", () => {
  afterEach(() => {
    resetExtraMessages();
  });

  it("leaves core tables unchanged until a host registers extras", () => {
    expect(getMessages("en").ui.hostBanner).toBeUndefined();
    expect(getMessages("en").ui.commandLine).toBe("Command line");
  });

  it("overlays extra ui keys per locale without mutating the core table", () => {
    registerExtraMessages({
      en: { hostBanner: "Host", extraAction: "Go" },
      de: { hostBanner: "Host", extraAction: "Los" },
    });
    expect(getMessages("en").ui.hostBanner).toBe("Host");
    expect(getMessages("en").ui.extraAction).toBe("Go");
    expect(getMessages("de").ui.extraAction).toBe("Los");
    expect(getMessages("en").ui.commandLine).toBe("Command line");
    expect(getMessages("en")).toBe(getMessages("en"));
    resetExtraMessages();
    expect(getMessages("en").ui.hostBanner).toBeUndefined();
  });
});
