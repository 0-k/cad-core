import { afterEach, describe, expect, it } from "vitest";
import { createDefaultDocument } from "../domain/document";
import { getCoreConfig, resetCoreConfig, setCoreConfig } from "./config";

describe("core config defaults", () => {
  afterEach(() => {
    resetCoreConfig();
  });

  it("uses an empty title-block company and cad-theme storage key", () => {
    resetCoreConfig();
    expect(getCoreConfig().titleBlockCompany).toBe("");
    expect(getCoreConfig().themeStorageKey).toBe("cad-theme");
    expect(getCoreConfig().localeStorageKey).toBe("cad-locale");
    expect(getCoreConfig().appTitle).toBe("CAD");
    expect(createDefaultDocument("core").sheet?.titleBlock?.company).toBe("");
  });

  it("lets a product overlay replace company, theme key, and locale key", () => {
    setCoreConfig({
      titleBlockCompany: "Acme",
      themeStorageKey: "acme-theme",
      localeStorageKey: "acme-locale",
    });
    expect(getCoreConfig().titleBlockCompany).toBe("Acme");
    expect(getCoreConfig().themeStorageKey).toBe("acme-theme");
    expect(getCoreConfig().localeStorageKey).toBe("acme-locale");
    expect(createDefaultDocument("overlay").sheet?.titleBlock?.company).toBe(
      "Acme",
    );
  });
});
