import userEvent from "@testing-library/user-event";
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Pagination } from "./Pagination";
import { renderWithProviders } from "../test/render";

describe("Pagination", () => {
  it("renders nothing when there is only a single page", () => {
    const { container } = renderWithProviders(
      <Pagination
        page={0}
        hasPrev={false}
        hasNext={false}
        onPrev={() => {}}
        onNext={() => {}}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the human-friendly 1-based page number", () => {
    renderWithProviders(
      <Pagination
        page={2}
        hasPrev
        hasNext
        onPrev={() => {}}
        onNext={() => {}}
      />,
    );
    // page index 2 → "Page 3"
    expect(screen.getByText("Page 3")).toBeInTheDocument();
  });

  it("disables Previous on the first page and Next on the last", () => {
    renderWithProviders(
      <Pagination
        page={0}
        hasPrev={false}
        hasNext
        onPrev={() => {}}
        onNext={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next" })).toBeEnabled();
  });

  it("invokes the correct handler on click", async () => {
    const onPrev = vi.fn();
    const onNext = vi.fn();
    renderWithProviders(
      <Pagination page={1} hasPrev hasNext onPrev={onPrev} onNext={onNext} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    await userEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(onPrev).toHaveBeenCalledTimes(1);
  });

  it("exposes an accessible navigation landmark", () => {
    renderWithProviders(
      <Pagination
        page={0}
        hasPrev
        hasNext
        onPrev={() => {}}
        onNext={() => {}}
      />,
    );
    expect(screen.getByRole("navigation", { name: "Pagination" })).toBeInTheDocument();
  });
});
