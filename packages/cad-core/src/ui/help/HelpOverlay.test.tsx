// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { writeSharedLocale } from "../../i18n/locale";
import { HelpOverlay } from "./HelpOverlay";

describe("HelpOverlay", () => {
  beforeEach(() => {
    writeSharedLocale("en");
  });

  afterEach(() => {
    writeSharedLocale("en");
    cleanup();
  });

  it("renders nothing when closed", () => {
    render(<HelpOverlay open={false} onClose={() => {}} />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens the reference, filters by group, and closes via the button", () => {
    const onClose = () => {
      closed += 1;
    };
    let closed = 0;
    render(<HelpOverlay open onClose={onClose} />);
    const dialog = screen.getByRole("dialog");
    expect(dialog.textContent).toMatch(/Help \/ Feature Tree/);
    expect(dialog.textContent).toMatch(/Document & parameters/);
    expect(screen.getByRole("tab", { name: "All" })).toBeTruthy();
    expect(screen.getByText("Select")).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "2D Sketch", level: 4 }),
    ).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "Navigate", level: 4 }),
    ).toBeTruthy();
    const sketch = screen
      .getByRole("dialog")
      .querySelector('[data-help-chapter="draw"]');
    expect(sketch?.querySelector('[data-help-id="line"]')).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "2D Sketch" }));
    expect(screen.getByText("Line")).toBeTruthy();
    expect(screen.queryByText("Select")).toBeNull();
    expect(dialog.querySelector('[data-help-id="line"]')).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(closed).toBe(1);
  });

  it("closes on backdrop click and Escape", () => {
    let closed = 0;
    const { rerender } = render(
      <HelpOverlay open onClose={() => (closed += 1)} />,
    );
    fireEvent.mouseDown(screen.getByTestId("help-overlay"));
    expect(closed).toBe(1);

    closed = 0;
    rerender(<HelpOverlay open onClose={() => (closed += 1)} />);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(closed).toBe(1);
  });

  it("filters by search text", () => {
    render(<HelpOverlay open onClose={() => {}} />);
    fireEvent.change(
      screen.getByRole("searchbox", { name: "Filter tools and icons…" }),
      { target: { value: "extrude" } },
    );
    expect(screen.getByText("Extrude")).toBeTruthy();
    expect(screen.queryByText("Select")).toBeNull();
  });

  it("switches language from the header and updates Help copy", () => {
    render(<HelpOverlay open onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText("Language"), {
      target: { value: "de" },
    });
    expect(screen.getByRole("dialog").textContent).toMatch(
      /Hilfe \/ Feature-Baum/,
    );
    expect(screen.getByRole("tab", { name: "Alle" })).toBeTruthy();
    expect(screen.getByLabelText("Sprache")).toBeTruthy();
  });

  it("renders real SVG icons for catalog tools", () => {
    render(<HelpOverlay open onClose={() => {}} />);
    const line = screen
      .getByRole("dialog")
      .querySelector('[data-help-id="line"] svg');
    const arc = screen
      .getByRole("dialog")
      .querySelector('[data-help-id="arc"] svg');
    expect(line).toBeTruthy();
    expect(arc).toBeTruthy();
  });
});
