// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useCadStore } from "../store/cadStore";
import { TooltipProvider } from "../components/ui/tooltip";
import { HelpOverlayHost } from "./help/HelpOverlay";
import { Toolbar } from "./Toolbar";

vi.mock("../io/pdf", () => ({
  downloadPdf: async () => undefined,
  printDocumentPdf: async () => undefined,
}));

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
