import { createHash } from "node:crypto";

export function isAuthorizedSeedImageSource(source: string) {
  try {
    const url = new URL(source);
    return (
      url.protocol === "https:" &&
      url.hostname === "res.cloudinary.com" &&
      url.pathname.startsWith("/swiggy/image/upload/")
    );
  } catch {
    return false;
  }
}

export function seedImagePublicId(source: string) {
  const hash = createHash("sha256").update(source).digest("hex").slice(0, 24);
  return `seed-${hash}`;
}
