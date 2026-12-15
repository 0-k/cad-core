import { afterEach, describe, expect, it } from "vitest";
import { resetCoreConfig, setCoreConfig } from "../core/config";
import { localeEventName, localeStorageKey } from "./locale";

describe("locale storage key", () => {
  afterEach(() => {
    resetCoreConfig();
  });

  it("defaults to cad-locale", () => {
    resetCoreConfig();
    expect(localeStorageKey()).toBe("cad-locale");
    expect(localeEventName()).toBe("cad-locale");
  });

  it("follows setCoreConfig so hosts can keep a product key", () => {
    setCoreConfig({ localeStorageKey: "host-locale" });
    expect(localeStorageKey()).toBe("host-locale");
    expect(localeEventName()).toBe("host-locale");
  });
});
