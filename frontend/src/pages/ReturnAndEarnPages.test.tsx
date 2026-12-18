import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../api/client";
import { RewardsPage } from "./ReturnAndEarnPages";

vi.mock("../api/client", () => ({ apiClient: vi.fn() }));
vi.mock("qrcode", () => ({
  default: { toDataURL: vi.fn(async (payload: string) => `data:${payload}`) },
}));

const mockedApiClient = vi.mocked(apiClient);

describe("RewardsPage", () => {
  beforeEach(() => {
    mockedApiClient.mockImplementation((async (path: string) => {
      if (path === "/containers/returnable") {
        return {
          containers: [{
            id: "container-1",
            vendorName: "Campus Kitchen",
            packagingType: "REUSABLE_CONTAINER",
            status: "WITH_CUSTOMER",
            reusable: true,
            qrPayload: "return-token",
          }],
        };
      }
      if (path === "/rewards") {
        return {
          balancePoints: 0,
          discountValuePaise: 0,
          pointsPerVerifiedReturn: 10,
          entries: [],
        };
      }
      throw new Error(`Unexpected API request: ${path}`);
    }) as typeof apiClient);
  });

  it("generates return QR locally from the eligible-container response", async () => {
    render(<RewardsPage />);

    expect(await screen.findByAltText("Return QR for Campus Kitchen"))
      .toHaveAttribute("src", "data:return-token");
    expect(mockedApiClient.mock.calls.map(([path]) => path)).toEqual([
      "/containers/returnable",
      "/rewards",
    ]);
  });
});
