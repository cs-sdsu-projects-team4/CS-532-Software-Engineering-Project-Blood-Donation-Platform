import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import StatusBadge from "./StatusBadge";
import type { RequestStatus } from "../types/request";
import { renderWithProviders } from "../test/render";

describe("StatusBadge", () => {
  it.each<[RequestStatus, string]>([
    ["pending_approval", "Pending approval"],
    ["approved", "Approved"],
    ["fulfilled", "Completed"],
    ["cancelled", "Cancelled"],
    ["expired", "Expired"],
  ])("renders the localized label for %s", (status, label) => {
    renderWithProviders(<StatusBadge status={status} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });
});
