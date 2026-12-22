// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { localeStorageKey, writeSharedLocale } from "../../i18n";
import { NeutralHeader } from "./NeutralHeader";

describe("NeutralHeader language dropdown", () => {
  beforeEach(() => {
    localStorage.removeItem(localeStorageKey());
    writeSharedLocale("en");
  });

  afterEach(() => {
    writeSharedLocale("en");
    localStorage.removeItem(localeStorageKey());
    cleanup();
  });

  it("lists locales and persists a language change immediately", () => {
    render(<NeutralHeader />);
    const select = screen.getByRole("combobox", { name: "Language" });
    expect((select as HTMLSelectElement).value).toBe("en");
    expect(
      screen.getByRole("option", { name: "English" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("option", { name: "Deutsch" }),
    ).toBeTruthy();

    fireEvent.change(select, { target: { value: "de" } });
    expect(document.documentElement.lang).toBe("de");
    expect(localStorage.getItem(localeStorageKey())).toBe("de");
    expect(screen.getByRole("combobox", { name: "Sprache" })).toBeTruthy();
    expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe(
      "de",
    );
  });
});
