import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiClient } from "./client";

describe("apiClient", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns parsed JSON from a successful response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ value: "ok" }), { status: 200 }),
    ));

    await expect(apiClient<{ value: string }>("/health")).resolves.toEqual({ value: "ok" });
  });

  it("reports malformed successful JSON as an API response error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response("not-json", { status: 200 }),
    ));

    await expect(apiClient("/health")).rejects.toMatchObject({
      name: "ApiError",
      status: 200,
      code: "INVALID_RESPONSE",
    });
  });

  it("preserves structured errors from non-success responses", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: { code: "NOT_FOUND", message: "Missing." } }), {
        status: 404,
      }),
    ));

    await expect(apiClient("/missing")).rejects.toMatchObject(
      new ApiError("Missing.", 404, "NOT_FOUND"),
    );
  });
});
