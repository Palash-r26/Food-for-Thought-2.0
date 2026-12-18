import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { RoleNavigation } from "./RoleNavigation";

afterEach(cleanup);

describe("RoleNavigation", () => {
  it.each([
    ["CUSTOMER", [["Group order", "/join-group"], ["Meal planner", "/schedule"], ["Returns", "/rewards"]]],
    ["PARTNER", [["Orders", "/partner/orders"], ["Packaging", "/partner/packaging"], ["Menu", "/partner/menu"], ["Schedule", "/partner/schedule"]]],
    ["RIDER", [["Deliveries", "/rider/deliveries"]]],
    ["ADMIN", [["Review", "/admin/partners"], ["Recyclers", "/admin/recycling-partners"]]],
  ] as const)("shows %s links in the compact menu", (role, expectedLinks) => {
    render(
      <MemoryRouter>
        <RoleNavigation pathname="/" role={role} />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "More" }));
    const menu = within(screen.getByRole("navigation", { name: "Account navigation" }));
    for (const [label, href] of expectedLinks) {
      expect(menu.getByRole("link", { name: label })).toHaveAttribute("href", href);
    }
  });
});
