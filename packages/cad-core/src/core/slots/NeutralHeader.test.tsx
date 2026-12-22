// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { localeStorageKey, writeSharedLocale } from "../../i18n";
import { useCadStore } from "../../store/cadStore";
import { HelpOverlayHost } from "../../ui/help/HelpOverlay";
import { resetCoreConfig } from "../config";
import { NeutralHeader } from "./NeutralHeader";

describe("NeutralHeader Help button", () => {
  afterEach(() => {
    useCadStore.setState({ helpOpen: false });
    resetCoreConfig();
    cleanup();
  });

  it("opens and closes the Help overlay from the header ? button", () => {
    render(
      <>
        <NeutralHeader />
        <HelpOverlayHost />
      </>,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    const help = screen.getByRole("button", { name: "Help" });
    expect(help.closest("header")).toBeTruthy();
    fireEvent.click(help);
    expect(screen.getByRole("dialog").textContent).toMatch(
      /Help \/ Feature Tree/,
    );
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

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

  it("lists locale codes and persists a language change immediately", () => {
    render(<NeutralHeader />);
    const select = screen.getByRole("combobox", { name: "Language" });
    expect((select as HTMLSelectElement).value).toBe("en");
    expect(
      [...select.querySelectorAll("option")].map((el) => el.textContent),
    ).toEqual(["en", "se", "de", "fr", "fi"]);
    expect(
      (screen.getByRole("option", { name: "se" }) as HTMLOptionElement).value,
    ).toBe("sv");

    fireEvent.change(select, { target: { value: "de" } });
    expect(document.documentElement.lang).toBe("de");
    expect(localStorage.getItem(localeStorageKey())).toBe("de");
    expect(screen.getByRole("combobox", { name: "Sprache" })).toBeTruthy();
    expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe(
      "de",
    );
    expect(screen.getByRole("option", { name: "de" })).toBeTruthy();
    expect(screen.queryByRole("option", { name: "Deutsch" })).toBeNull();
  });
});
