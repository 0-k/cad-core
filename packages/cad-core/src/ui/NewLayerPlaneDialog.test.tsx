// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NewLayerPlaneDialog } from "./NewLayerPlaneDialog";
import type { NewLayerDialogResult } from "../domain/newLayerChoice";

afterEach(() => cleanup());

describe("NewLayerPlaneDialog", () => {
  it("Cancel and Escape create nothing", () => {
    const onClose = vi.fn<(result: NewLayerDialogResult) => void>();
    const { rerender } = render(<NewLayerPlaneDialog onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledWith({ kind: "cancel" });

    onClose.mockClear();
    rerender(<NewLayerPlaneDialog onClose={onClose} />);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onClose).toHaveBeenCalledWith({ kind: "cancel" });
  });

  it("Enter with the default Top selection matches today's add-layer", () => {
    const onClose = vi.fn<(result: NewLayerDialogResult) => void>();
    render(<NewLayerPlaneDialog onClose={onClose} />);
    expect(
      (screen.getByRole("radio", { name: "Top" }) as HTMLInputElement).checked,
    ).toBe(true);
    fireEvent.submit(screen.getByRole("dialog"));
    expect(onClose).toHaveBeenCalledWith({
      kind: "principal",
      plane: "top",
      offsetMm: 0,
    });
  });

  it("Pick a face and Plane from 3 points do not create a layer in the dialog", () => {
    const onClose = vi.fn<(result: NewLayerDialogResult) => void>();
    render(<NewLayerPlaneDialog onClose={onClose} />);
    fireEvent.click(screen.getByRole("radio", { name: "Pick a face" }));
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    expect(onClose).toHaveBeenCalledWith({ kind: "pickFace" });

    onClose.mockClear();
    cleanup();
    render(<NewLayerPlaneDialog onClose={onClose} />);
    fireEvent.click(
      screen.getByRole("radio", { name: "Plane from 3 points" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    expect(onClose).toHaveBeenCalledWith({ kind: "pickPoints" });
  });
});
