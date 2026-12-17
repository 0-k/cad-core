// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createDefaultDocument } from "../domain/document";
import { TooltipProvider } from "../components/ui/tooltip";
import { useCadStore } from "../store/cadStore";
import { ChromeShellProvider } from "./ChromeMenu";
import { LayerVisibilityMenu } from "./LayerVisibilityMenu";

describe("LayerVisibilityMenu", () => {
  beforeEach(() => {
    const doc = createDefaultDocument("vis");
    useCadStore.setState({ doc, activeLayerId: doc.layers[0]!.id });
  });

  afterEach(() => {
    cleanup();
  });

  it("offers show, hide layer and content, hide layer only, isolate, and show all", () => {
    const layer = useCadStore.getState().doc.layers[0]!;
    render(
      <TooltipProvider delayDuration={0}>
        <ChromeShellProvider>
          <LayerVisibilityMenu layer={layer} />
        </ChromeShellProvider>
      </TooltipProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Layer visibility" }));
    expect(screen.getByRole("menuitem", { name: /Show$/ })).toBeTruthy();
    expect(
      screen.getByRole("menuitem", { name: /Hide layer & content/ }),
    ).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: /Hide layer only/ })).toBeTruthy();
    expect(
      screen.getByRole("menuitem", { name: /Show only this layer & content/ }),
    ).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: /Show all layers/ })).toBeTruthy();
  });

  it("hide layer only sets showPlane false and keeps the layer visible", () => {
    const layer = useCadStore.getState().doc.layers[0]!;
    render(
      <TooltipProvider delayDuration={0}>
        <ChromeShellProvider>
          <LayerVisibilityMenu layer={layer} />
        </ChromeShellProvider>
      </TooltipProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Layer visibility" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Hide layer only/ }));
    const next = useCadStore.getState().doc.layers[0]!;
    expect(next.visible).toBe(true);
    expect(next.showPlane).toBe(false);
  });
});
