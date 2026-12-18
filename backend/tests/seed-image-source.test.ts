import { describe, expect, it } from "vitest";
import {
  isAuthorizedSeedImageSource,
  seedImagePublicId,
} from "../src/lib/seed-image-source.js";

describe("seed image source allowlist", () => {
  it("allows only HTTPS images from the authorized seed account", () => {
    expect(
      isAuthorizedSeedImageSource(
        "https://res.cloudinary.com/swiggy/image/upload/sample-dish",
      ),
    ).toBe(true);
    expect(
      isAuthorizedSeedImageSource(
        "https://res.cloudinary.com/other/image/upload/sample-dish",
      ),
    ).toBe(false);
    expect(
      isAuthorizedSeedImageSource(
        "http://res.cloudinary.com/swiggy/image/upload/sample-dish",
      ),
    ).toBe(false);
    expect(isAuthorizedSeedImageSource("https://example.test/image.png")).toBe(false);
  });

  it("derives a stable Cloudinary ID from each source URL", () => {
    const source = "https://res.cloudinary.com/swiggy/image/upload/sample-dish";
    expect(seedImagePublicId(source)).toBe(seedImagePublicId(source));
    expect(seedImagePublicId(source)).not.toBe(
      seedImagePublicId("https://res.cloudinary.com/swiggy/image/upload/another-dish"),
    );
  });
});
