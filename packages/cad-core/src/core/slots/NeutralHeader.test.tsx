// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { localeStorageKey, writeSharedLocale } from "../../i18n";
import {
  TOOL_BUTTON_DISPLAY_KEY,
  writeToolButtonDisplay,
} from "../../ui/toolButtonDisplay";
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

describe("NeutralHeader tool display switcher", () => {
  beforeEach(() => {
    localStorage.removeItem(TOOL_BUTTON_DISPLAY_KEY);
    writeToolButtonDisplay("icons-and-text");
  });

  afterEach(() => {
    localStorage.removeItem(TOOL_BUTTON_DISPLAY_KEY);
    writeToolButtonDisplay("icons-and-text");
    cleanup();
  });

  it("shows an icon trigger and explanations only in the dropdown", () => {
    render(<NeutralHeader />);
    expect(screen.queryByRole("combobox", { name: "Tool buttons" })).toBeNull();
    const trigger = screen.getByRole("button", { name: "Tool buttons" });
    expect(trigger.closest("header")).toBeTruthy();
    expect(trigger.textContent).toBe("");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(screen.queryByText("Text and icons")).toBeNull();

    fireEvent.click(trigger);
    expect(screen.getByRole("menu", { name: "Tool buttons" })).toBeTruthy();
    expect(screen.getByRole("menuitemradio", { name: "Icons only" })).toBeTruthy();
    expect(
      screen.getByRole("menuitemradio", { name: "Text and icons" }),
    ).toBeTruthy();
    expect(screen.getByRole("menuitemradio", { name: "Text only" })).toBeTruthy();

    fireEvent.click(screen.getByRole("menuitemradio", { name: "Icons only" }));
    expect(localStorage.getItem(TOOL_BUTTON_DISPLAY_KEY)).toBe("icons");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(screen.getByRole("button", { name: "Tool buttons" }).title).toBe(
      "Icons only",
    );
  });
});
