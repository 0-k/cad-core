import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useCadStore } from "@materialssystems/cad-core/store/cadStore";
import { createDefaultDocument } from "@materialssystems/cad-core/domain/document";
import { MaterialsPanel } from "../src/MaterialsPanel";
import { assignmentOf } from "../src/assignment";

const stored = () => assignmentOf(useCadStore.getState().doc, "body-1");

describe("MaterialsPanel", () => {
  beforeEach(() => {
    useCadStore.setState({
      doc: createDefaultDocument("m"),
      activeFeatureId: null,
      bodyMassById: { "body-1": { volumeMm3: 1_000_000, areaMm2: 60_000 } },
    });
  });
  afterEach(cleanup);

  it("explains what to do without bodies", () => {
    useCadStore.setState({ bodyMassById: {} });
    render(<MaterialsPanel />);
    expect(screen.getByText(/No solid bodies yet/)).toBeTruthy();
  });

  it("assigns, changes country, swaps and undoes", () => {
    render(<MaterialsPanel />);
    fireEvent.change(screen.getByLabelText("Material"), { target: { value: "al-6061" } });
    expect(screen.getByText("2.70 kg")).toBeTruthy();
    expect(screen.getByText("25.77 kg CO₂e")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Made in"), { target: { value: "NO" } });
    expect(screen.getByText("13.56 kg CO₂e")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Use Aluminium 6061-T6, recycled" }));
    expect(stored()).toEqual({ indexMaterialId: "al-6061-rec", country: "NO" });
    useCadStore.getState().undo();
    expect(stored()?.indexMaterialId).toBe("al-6061");
  });

  it("counts shaping and shows where values come from", () => {
    render(<MaterialsPanel />);
    fireEvent.change(screen.getByLabelText("Material"), { target: { value: "abs" } });
    fireEvent.change(screen.getByLabelText("Made in"), { target: { value: "custom" } });
    const before = stored();
    expect(screen.queryByText("of which shaping")).toBeNull();
    fireEvent.change(screen.getByLabelText("Shaped by"), { target: { value: "injection" } });
    expect(stored()).toEqual({ ...before, process: "injection" });
    expect(screen.getByText("of which shaping")).toBeTruthy();
    expect(screen.getByText("Impact, notched Izod")).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "source", hidden: true }).length).toBeGreaterThan(3);
    fireEvent.change(screen.getByLabelText("Shaped by"), { target: { value: "" } });
    expect(stored()).toEqual(before);
  });

  it("accepts a custom mix and rejects a negative one", () => {
    render(<MaterialsPanel />);
    fireEvent.change(screen.getByLabelText("Material"), { target: { value: "abs" } });
    fireEvent.change(screen.getByLabelText("Made in"), { target: { value: "custom" } });
    const input = screen.getByLabelText("g CO₂e/kWh") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "50" } });
    fireEvent.blur(input);
    expect(stored()?.gco2ePerKwh).toBe(50);
    fireEvent.change(input, { target: { value: "-5" } });
    fireEvent.blur(input);
    expect(stored()?.gco2ePerKwh).toBe(50);
  });
});
