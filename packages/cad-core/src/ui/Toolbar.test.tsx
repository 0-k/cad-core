// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { TooltipProvider } from "../components/ui/tooltip";
import { createDefaultDocument } from "../domain/document";
import { useCadStore } from "../store/cadStore";
import { HelpOverlayHost } from "./help/HelpOverlay";
import { Toolbar } from "./Toolbar";
import {
  TOOL_BUTTON_DISPLAY_KEY,
  writeToolButtonDisplay,
} from "./toolButtonDisplay";

vi.mock("../io/pdf", () => ({
  downloadPdf: async () => undefined,
  printDocumentPdf: async () => undefined,
}));

function renderToolbar() {
  return render(
    <TooltipProvider delayDuration={0}>
      <Toolbar />
    </TooltipProvider>,
  );
}

function labelText(el: HTMLElement | null) {
  return el?.querySelector(".tool-btn-label")?.textContent ?? "";
}

describe("Toolbar Help button", () => {
  afterEach(() => {
    useCadStore.setState({ helpOpen: false });
    cleanup();
  });

  it("opens and closes the Help overlay from the ? button", () => {
    render(
      <TooltipProvider delayDuration={0}>
        <Toolbar />
        <HelpOverlayHost />
      </TooltipProvider>,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Help" }));
    expect(screen.getByRole("dialog").textContent).toMatch(
      /Help \/ Feature Tree/,
    );
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

const PINNED_GROUPS_KEY = "cad.pinnedToolGroups";

describe("Toolbar tool groups", () => {
  beforeEach(() => {
    const doc = createDefaultDocument("toolbar");
    useCadStore.setState({
      doc,
      activeLayerId: doc.layers[0]!.id,
      activeTool: "select",
      activeSubTool: "select-pointer",
      mode: "2d",
    });
    localStorage.removeItem(TOOL_BUTTON_DISPLAY_KEY);
    localStorage.removeItem(PINNED_GROUPS_KEY);
    writeToolButtonDisplay("icons-and-text");
  });

  afterEach(() => {
    localStorage.removeItem(TOOL_BUTTON_DISPLAY_KEY);
    localStorage.removeItem(PINNED_GROUPS_KEY);
    writeToolButtonDisplay("icons-and-text");
    cleanup();
  });

  it("does not expand a tool group on hover", () => {
    renderToolbar();
    const group = screen.getByRole("group", { name: "Navigate" });
    const trigger = screen.getByRole("button", { name: "Navigate" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("button", { name: "Pan" })).toBeNull();

    fireEvent.mouseEnter(group);
    fireEvent.mouseEnter(trigger);
    fireEvent.pointerEnter(group);
    fireEvent.pointerEnter(trigger);

    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("button", { name: "Pan" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Select/ })).toBeNull();
  });

  it("pins a tool group on headline click and unpins on a second click", () => {
    renderToolbar();
    const trigger = screen.getByRole("button", { name: "Navigate" });
    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(trigger.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "Pan" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Select/ })).toBeTruthy();
    expect(JSON.parse(localStorage.getItem(PINNED_GROUPS_KEY) ?? "[]")).toContain(
      "navigate",
    );

    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(trigger.getAttribute("aria-pressed")).toBe("false");
    expect(screen.queryByRole("button", { name: "Pan" })).toBeNull();
    expect(JSON.parse(localStorage.getItem(PINNED_GROUPS_KEY) ?? "[]")).not.toContain(
      "navigate",
    );
  });

  it("keeps a pinned group open on outside pointerdown and Escape", () => {
    renderToolbar();
    const trigger = screen.getByRole("button", { name: "Navigate" });
    fireEvent.click(trigger);
    expect(screen.getByRole("button", { name: "Pan" })).toBeTruthy();

    fireEvent.pointerDown(document.body);
    expect(screen.getByRole("button", { name: "Pan" })).toBeTruthy();
    expect(trigger.getAttribute("aria-expanded")).toBe("true");

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("button", { name: "Pan" })).toBeTruthy();
    expect(trigger.getAttribute("aria-pressed")).toBe("true");
  });

  it("renders localized tool names under icons in the group and subtool flyout", () => {
    renderToolbar();
    fireEvent.click(screen.getByRole("button", { name: "Navigate" }));
    const select = screen.getByRole("button", { name: /^Select/ });
    const pan = screen.getByRole("button", { name: "Pan" });
    expect(labelText(select)).toBe("Select");
    expect(labelText(pan)).toBe("Pan");
    expect(
      screen.getByRole("button", { name: "Navigate" }).querySelector(
        ".tool-group-label",
      )?.textContent,
    ).toBe("Navigate");

    fireEvent.mouseEnter(select);
    expect(screen.queryByRole("menu")).toBeNull();

    fireEvent.click(select);
    const flyout = screen.getByRole("menu", { name: "Select subtools" });
    expect(flyout).toBeTruthy();
    const pointer = screen.getByRole("menuitem", { name: "Pointer" });
    const lasso = screen.getByRole("menuitem", { name: "Lasso" });
    expect(labelText(pointer)).toBe("Pointer");
    expect(labelText(lasso)).toBe("Lasso");
  });

  it("opens a subtool flyout on click, not hover, and closes after a pick", () => {
    renderToolbar();
    fireEvent.click(screen.getByRole("button", { name: "Navigate" }));
    const select = screen.getByRole("button", { name: /^Select/ });

    fireEvent.mouseEnter(select);
    fireEvent.mouseEnter(select.parentElement!);
    expect(screen.queryByRole("menu")).toBeNull();
    expect(select.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(select);
    expect(select.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("menu", { name: "Select subtools" })).toBeTruthy();

    fireEvent.click(screen.getByRole("menuitem", { name: "Lasso" }));
    expect(screen.queryByRole("menu")).toBeNull();
    expect(useCadStore.getState().activeSubTool).toBe("select-lasso");
    expect(screen.getByRole("button", { name: "Pan" })).toBeTruthy();
  });

  it("closes a subtool flyout with Escape before collapsing the group", () => {
    renderToolbar();
    fireEvent.click(screen.getByRole("button", { name: "Navigate" }));
    fireEvent.click(screen.getByRole("button", { name: /^Select/ }));
    expect(screen.getByRole("menu", { name: "Select subtools" })).toBeTruthy();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(screen.getByRole("button", { name: "Pan" })).toBeTruthy();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("button", { name: "Pan" })).toBeTruthy();
  });

  it("switches tool buttons between icons only, text and icons, and text only", () => {
    renderToolbar();
    const display = screen.getByRole("combobox", { name: "Tool buttons" });
    expect((display as HTMLSelectElement).value).toBe("icons-and-text");
    fireEvent.click(screen.getByRole("button", { name: "Navigate" }));
    const pan = () => screen.getByRole("button", { name: "Pan" });
    const select = () => screen.getByRole("button", { name: /^Select/ });

    expect(labelText(pan())).toBe("Pan");
    expect(pan().querySelector(".tool-btn-glyph")).toBeTruthy();
    expect(labelText(select())).toBe("Select");
    expect(select().querySelector(".tool-btn-glyph")).toBeTruthy();

    fireEvent.change(display, { target: { value: "icons" } });
    expect(localStorage.getItem(TOOL_BUTTON_DISPLAY_KEY)).toBe("icons");
    expect(pan().querySelector(".tool-btn-label")).toBeNull();
    expect(pan().querySelector(".tool-btn-glyph")).toBeTruthy();
    expect(select().querySelector(".tool-btn-label")).toBeNull();
    expect(select().querySelector(".tool-btn-glyph")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Navigate" }).querySelector(
        ".tool-btn-label",
      ),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "Navigate" }).querySelector(
        ".tool-group-label",
      )?.textContent,
    ).toBe("Navigate");

    fireEvent.click(select());
    expect(
      screen.getByRole("menuitem", { name: "Pointer" }).querySelector(
        ".tool-btn-label",
      ),
    ).toBeNull();
    expect(
      screen.getByRole("menuitem", { name: "Pointer" }).querySelector(
        ".tool-btn-glyph",
      ),
    ).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });

    fireEvent.change(display, { target: { value: "text" } });
    expect(localStorage.getItem(TOOL_BUTTON_DISPLAY_KEY)).toBe("text");
    expect(labelText(pan())).toBe("Pan");
    expect(pan().querySelector(".tool-btn-glyph")).toBeNull();
    expect(labelText(select())).toBe("Select");
    expect(select().querySelector(".tool-btn-glyph")).toBeNull();
    expect(
      screen.getByRole("button", { name: "Navigate" }).querySelector(
        ".tool-group-label",
      )?.textContent,
    ).toBe("Navigate");
    expect(
      screen.getByRole("button", { name: "Navigate" }).querySelector(
        ".tool-btn-glyph",
      ),
    ).toBeNull();

    fireEvent.click(select());
    const pointer = screen.getByRole("menuitem", { name: "Pointer" });
    expect(labelText(pointer)).toBe("Pointer");
    expect(pointer.querySelector(".tool-btn-glyph")).toBeNull();
  });

  it("restores pinned groups from localStorage", () => {
    localStorage.setItem(PINNED_GROUPS_KEY, JSON.stringify(["navigate"]));
    renderToolbar();
    const trigger = screen.getByRole("button", { name: "Navigate" });
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(trigger.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "Pan" })).toBeTruthy();
  });

  it("restores the persisted tool-button display mode", () => {
    writeToolButtonDisplay("text");
    renderToolbar();
    expect(
      (screen.getByRole("combobox", { name: "Tool buttons" }) as HTMLSelectElement)
        .value,
    ).toBe("text");
    fireEvent.click(screen.getByRole("button", { name: "Navigate" }));
    expect(labelText(screen.getByRole("button", { name: "Pan" }))).toBe("Pan");
    expect(
      screen.getByRole("button", { name: "Pan" }).querySelector(".tool-btn-glyph"),
    ).toBeNull();
  });
});
