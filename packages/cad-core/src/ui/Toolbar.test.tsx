// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { TooltipProvider } from "../components/ui/tooltip";
import { createDefaultDocument } from "../domain/document";
import { useCadStore } from "../store/cadStore";
import { Toolbar } from "./Toolbar";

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
  });

  afterEach(() => {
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

  it("expands a tool group on click and collapses on a second click", () => {
    renderToolbar();
    const trigger = screen.getByRole("button", { name: "Navigate" });
    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("button", { name: "Pan" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Select/ })).toBeTruthy();

    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("button", { name: "Pan" })).toBeNull();
  });

  it("closes an open group on outside pointerdown and Escape", () => {
    renderToolbar();
    const trigger = screen.getByRole("button", { name: "Navigate" });
    fireEvent.click(trigger);
    expect(screen.getByRole("button", { name: "Pan" })).toBeTruthy();

    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("button", { name: "Pan" })).toBeNull();
    expect(trigger.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(trigger);
    expect(screen.getByRole("button", { name: "Pan" })).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("button", { name: "Pan" })).toBeNull();
  });

  it("renders localized tool names under icons in the group and subtool flyout", () => {
    renderToolbar();
    fireEvent.click(screen.getByRole("button", { name: "Navigate" }));
    const select = screen.getByRole("button", { name: /^Select/ });
    const pan = screen.getByRole("button", { name: "Pan" });
    expect(labelText(select)).toBe("Select");
    expect(labelText(pan)).toBe("Pan");
    expect(labelText(screen.getByRole("button", { name: "Navigate" }))).toBe(
      "Navigate",
    );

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
    expect(screen.queryByRole("button", { name: "Pan" })).toBeNull();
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
    expect(screen.queryByRole("button", { name: "Pan" })).toBeNull();
  });
});
