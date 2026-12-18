import { createClient } from "redis";
import { env } from "../config/env.js";

const client = env.REDIS_URL
  ? createClient({
      url: env.REDIS_URL,
      socket: { connectTimeout: 3000 },
    })
  : null;

export function getRedisClient() {
  return client;
}

client?.on("error", (error) => {
  console.error("Redis cache client error:", error.message);
});

export async function connectRedis() {
  if (!client) {
    console.info("Redis cache disabled: REDIS_URL is not configured.");
    return;
  }

  try {
    await client.connect();
    console.info("Redis cache connected.");
  } catch (error) {
    console.error(
      "Redis cache connection failed; catalog requests will use PostgreSQL:",
      error instanceof Error ? error.message : "Unknown Redis error",
    );
  }
}

export async function closeRedis() {
  if (client?.isOpen) await client.quit();
}

export async function getCachedJson<T>(key: string): Promise<T | null> {
  if (!client?.isReady) return null;

  try {
    const value = await client.get(key);
    if (value === null) return null;
    return JSON.parse(value) as T;
  } catch (error) {
    console.error(
      `Redis cache read failed for ${key}:`,
      error instanceof Error ? error.message : "Unknown Redis error",
    );
    return null;
  }
}

export async function setCachedJson(key: string, value: unknown) {
  if (!client?.isReady) return;

  try {
    await client.set(key, JSON.stringify(value), { EX: 60 });
  } catch (error) {
    console.error(
      `Redis cache write failed for ${key}:`,
      error instanceof Error ? error.message : "Unknown Redis error",
    );
  }
}

export async function invalidateCatalogCache() {
  if (!client?.isReady) return;

  try {
    let cursor = "0";
    do {
      const result = await client.scan(cursor, {
        MATCH: "catalog:*",
        COUNT: 100,
      });
      cursor = result.cursor;
      if (result.keys.length) await client.unlink(result.keys);
    } while (cursor !== "0");
  } catch (error) {
    console.error(
      "Redis catalog cache invalidation failed:",
      error instanceof Error ? error.message : "Unknown Redis error",
    );
  }
}
