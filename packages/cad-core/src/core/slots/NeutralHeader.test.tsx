// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
