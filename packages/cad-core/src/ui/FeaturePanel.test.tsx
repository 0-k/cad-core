// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { TooltipProvider } from "../components/ui/tooltip";
import { createDefaultDocument } from "../domain/document";
import { useCadStore } from "../store/cadStore";
import { FeaturePanel } from "./FeaturePanel";

describe("FeaturePanel header tabs", () => {
  beforeEach(() => {
    const doc = createDefaultDocument("panel");
    useCadStore.setState({
      doc,
      activeLayerId: doc.layers[0]!.id,
      ui: { leftRailOpen: true, inspectorOpen: true },
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("puts Parameters and Actions on header tabs instead of body collapses", () => {
    render(
      <TooltipProvider delayDuration={0}>
        <FeaturePanel />
      </TooltipProvider>,
    );
    expect(
      screen.getByRole("button", { name: "Layers & Actions" }),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Parameters" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Actions" })).toBeNull();

    const layers = screen.getByRole("tab", { name: "Layers" });
    const parameters = screen.getByRole("tab", { name: "Parameters" });
    const actions = screen.getByRole("tab", { name: "Actions" });
    expect(layers.getAttribute("aria-selected")).toBe("true");
    expect(screen.getByText("Layer 1")).toBeTruthy();
    expect(
      screen.queryByText("Bind extrude depth / layer Z to named values."),
    ).toBeNull();

    fireEvent.click(parameters);
    expect(parameters.getAttribute("aria-selected")).toBe("true");
    expect(
      screen.getByText("Bind extrude depth / layer Z to named values."),
    ).toBeTruthy();
    expect(screen.queryByText("Layer 1")).toBeNull();

    fireEvent.click(actions);
    expect(actions.getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("button", { name: /Extrude$/ })).toBeTruthy();
    expect(screen.queryByText("Layer 1")).toBeNull();
  });
});
