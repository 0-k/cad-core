import { describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import { MeasurementCallouts, type CalloutItem } from "./MeasurementCallouts";

const item = (over: Partial<CalloutItem> = {}): CalloutItem => ({
  id: "e:length",
  text: "10.00 mm",
  kind: "length",
  value: 10,
  editable: true,
  appearance: "selected",
  screen: { x: 40, y: 40 },
  ...over,
});

describe("MeasurementCallouts", () => {
  it("opens an input on pointerdown and keeps it through the following mousedown", () => {
    const onCommit = vi.fn(() => true);
    const { container } = render(
      <MeasurementCallouts items={[item()]} unit="mm" onCommit={onCommit} />,
    );
    const pill = container.querySelector(".dim-callout--selected");
    expect(pill).toBeTruthy();
    fireEvent.pointerDown(pill!, { button: 0 });
    fireEvent.mouseDown(pill!, { button: 0 });
    const input = container.querySelector(".dim-callout-input");
    expect(input).toBeTruthy();
    fireEvent.blur(input!);
    expect(container.querySelector(".dim-callout-input")).toBeTruthy();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("commits a typed value on Enter", () => {
    const onCommit = vi.fn(() => true);
    const { container } = render(
      <MeasurementCallouts items={[item()]} unit="mm" onCommit={onCommit} />,
    );
    fireEvent.pointerDown(container.querySelector(".dim-callout")!, {
      button: 0,
    });
    const input = container.querySelector(".dim-callout-input") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "25" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith("e:length", 25);
  });

  it("rejects a non-positive length without calling onCommit", () => {
    const onCommit = vi.fn(() => true);
    const { container } = render(
      <MeasurementCallouts items={[item()]} unit="mm" onCommit={onCommit} />,
    );
    fireEvent.pointerDown(container.querySelector(".dim-callout")!, {
      button: 0,
    });
    const input = container.querySelector(".dim-callout-input") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "0" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onCommit).not.toHaveBeenCalled();
    expect(container.querySelector(".dim-callout-input")).toBeTruthy();
  });
});
