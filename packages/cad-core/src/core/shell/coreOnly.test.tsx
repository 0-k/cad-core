// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { resetCoreConfig, setCoreConfig } from "../config";
import {
  registerExtension,
  resetExtensions,
} from "../extensions/registry";
import { HeaderSlot } from "../slots/HeaderSlot";
import { RouteGate } from "../slots/RouteGate";

const brandHost = ["materials", "systems"].join(".");
const brandWords = ["materials", "systems"].join(" ");

function assertNoBrand(root: HTMLElement) {
  const text = `${root.textContent ?? ""} ${root.innerHTML}`;
  expect(text.toLowerCase()).not.toContain(brandHost);
  expect(text.toLowerCase()).not.toContain(brandWords);
  expect(root.querySelector(".brand-bar")).toBeNull();
  expect(root.querySelector('a[href*="materials"]')).toBeNull();
  expect(root.querySelector("img")).toBeNull();
  expect(root.querySelector("svg.brand-logo")).toBeNull();
}

describe("core-only shell (no product register)", () => {
  afterEach(() => {
    cleanup();
    resetExtensions();
    resetCoreConfig();
  });

  it("renders a generic header with configurable title and no logo", () => {
    const { container } = render(<HeaderSlot />);
    expect(
      screen.getByRole("banner").querySelector(".core-header__title")
        ?.textContent,
    ).toBe("CAD");
    expect(screen.getByRole("button", { name: "Help" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Language" })).toBeTruthy();
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("svg.brand-logo")).toBeNull();
    assertNoBrand(container);
  });

  it("uses a product Header when one is registered", () => {
    registerExtension({
      id: "header",
      Header: () => <header data-testid="product-header">Product stub</header>,
    });
    render(<HeaderSlot />);
    expect(screen.getByTestId("product-header").textContent).toBe(
      "Product stub",
    );
    expect(screen.queryByText("CAD")).toBeNull();
  });

  it("renders a minimal launch screen with New project and Open project", () => {
    let started = 0;
    const onNew = () => {
      started += 1;
    };
    setCoreConfig({ onNewProject: onNew });
    const { container } = render(
      <RouteGate
        path="/"
        app={<div data-testid="app">app</div>}
        onEnterApp={() => {
          started += 10;
        }}
      />,
    );
    expect(
      screen.getByRole("banner").querySelector(".core-header__title")
        ?.textContent,
    ).toBe("CAD");
    expect(screen.getByRole("heading", { name: "CAD" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "New project" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Open project" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Help" })).toBeTruthy();
    expect(screen.queryByTestId("app")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("svg.brand-logo")).toBeNull();
    expect(container.querySelector(".core-launch__error")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    assertNoBrand(container);
    fireEvent.click(screen.getByRole("button", { name: "New project" }));
    expect(started).toBe(11);
  });

  it("shows a file-open error on the launch card when JSON is invalid", async () => {
    let entered = 0;
    setCoreConfig({
      onOpenProjectJson: () => {
        throw new Error("unsupported");
      },
    });
    const { container } = render(
      <RouteGate
        path="/"
        app={<div data-testid="app">app</div>}
        onEnterApp={() => {
          entered += 1;
        }}
      />,
    );
    const input = container.querySelector('input[type="file"]');
    expect(input).toBeTruthy();
    const file = new File(["{nope}"], "bad.json", { type: "application/json" });
    fireEvent.change(input!, { target: { files: [file] } });
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toMatch(/could not open/i);
    expect(container.querySelectorAll(".core-launch__error")).toHaveLength(1);
    expect(entered).toBe(0);
    expect(screen.queryByTestId("app")).toBeNull();
    assertNoBrand(container);
  });

  it("still uses a registered Landing instead of the core launch screen", () => {
    registerExtension({
      id: "routes",
      Landing: ({ onEnterApp }) => (
        <div data-testid="product-landing">
          <button type="button" onClick={onEnterApp}>
            Enter
          </button>
        </div>
      ),
    });
    render(
      <RouteGate
        path="/"
        app={<div>app</div>}
        onEnterApp={() => undefined}
      />,
    );
    expect(screen.getByTestId("product-landing")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "New project" })).toBeNull();
  });

  it("shows the app on /app without the launch screen", () => {
    const { container } = render(
      <RouteGate
        path="/app"
        app={<div data-testid="app">editor</div>}
        onEnterApp={() => undefined}
      />,
    );
    expect(screen.getByTestId("app").textContent).toBe("editor");
    expect(screen.queryByRole("button", { name: "New project" })).toBeNull();
    assertNoBrand(container);
  });
});
