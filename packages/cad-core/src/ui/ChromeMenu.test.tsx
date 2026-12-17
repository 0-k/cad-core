// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import type { ReactElement } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { TooltipProvider } from "../components/ui/tooltip";
import {
  ChromeMenu,
  ChromeMenuItem,
  ChromeShellProvider,
} from "./ChromeMenu";

function wrap(ui: ReactElement) {
  return render(
    <TooltipProvider delayDuration={0}>
      <ChromeShellProvider>{ui}</ChromeShellProvider>
    </TooltipProvider>,
  );
}

describe("ChromeMenu", () => {
  afterEach(() => {
    cleanup();
  });

  it("opens on click and keeps items reachable", () => {
    let picked = "";
    wrap(
      <ChromeMenu id="model" label="Model" icon={<span>M</span>}>
        <ChromeMenuItem label="Extrude" onSelect={() => (picked = "extrude")} />
      </ChromeMenu>,
    );
    expect(screen.queryByRole("menu")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Model" }));
    expect(screen.getByRole("menu", { name: "Model" })).toBeTruthy();
    fireEvent.click(screen.getByRole("menuitem", { name: /Extrude/ }));
    expect(picked).toBe("extrude");
    expect(screen.queryByRole("menu")).toBeNull();
  });
});
