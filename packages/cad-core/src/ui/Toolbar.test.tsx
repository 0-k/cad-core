// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { TooltipProvider } from "../components/ui/tooltip";
import { Toolbar } from "./Toolbar";

vi.mock("../io/pdf", () => ({
  downloadPdf: async () => undefined,
  printDocumentPdf: async () => undefined,
}));

describe("Toolbar Help button", () => {
  afterEach(() => {
    cleanup();
  });

  it("opens and closes the Help overlay from the ? button", () => {
    render(
      <TooltipProvider delayDuration={0}>
        <Toolbar />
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
