import "dotenv/config";
import { app } from "./app.js";
import { env } from "./config/env.js";
import { closeRedis, connectRedis } from "./lib/redis-cache.js";

function start() {
  const server = app.listen(env.PORT, () => {
    console.log(`Backend listening on port ${env.PORT}`);
  });
  void connectRedis();

  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => {
      server.close(() => {
        void closeRedis().finally(() => process.exit(0));
      });
    });
  }
}

start();
