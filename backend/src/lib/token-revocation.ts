import { getRedisClient } from "./redis-cache.js";

const revokedInMemory = new Map<string, number>();

function pruneExpired(nowMs: number) {
  for (const [jti, expiresAtMs] of revokedInMemory.entries()) {
    if (expiresAtMs <= nowMs) {
      revokedInMemory.delete(jti);
    }
  }
}

export async function revokeToken(jti: string, expUnixSeconds?: number) {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const ttlSeconds = Math.max(1, (expUnixSeconds ?? nowSeconds + 900) - nowSeconds);
  revokedInMemory.set(jti, Date.now() + ttlSeconds * 1000);

  const client = getRedisClient();
  if (!client?.isReady) return;
  try {
    await client.set(`revoked:jti:${jti}`, "1", { EX: ttlSeconds });
  } catch (error) {
    console.error(
      "Redis token revocation write failed:",
      error instanceof Error ? error.message : "Unknown Redis error",
    );
  }
}

export async function isTokenRevoked(jti: string): Promise<boolean> {
  const nowMs = Date.now();
  pruneExpired(nowMs);
  const localExp = revokedInMemory.get(jti);
  if (localExp && localExp > nowMs) {
    return true;
  }

  const client = getRedisClient();
  if (!client?.isReady) return false;
  try {
    const exists = await client.get(`revoked:jti:${jti}`);
    return exists !== null;
  } catch (error) {
    console.error(
      "Redis token revocation check failed:",
      error instanceof Error ? error.message : "Unknown Redis error",
    );
    return false;
  }
}
