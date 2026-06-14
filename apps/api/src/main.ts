import { createPrismaProductStore } from "./product-store/prisma-product-store";
import type { HoneydoProductStore } from "./product-store/product-store";
import { buildApp } from "./app";

const port = Number(process.env.HONEYDO_APP_PORT ?? process.env.HONEYDO_API_PORT ?? 4000);

async function createRuntimeProductStore(): Promise<HoneydoProductStore> {
  return createPrismaProductStore();
}

const app = process.env.NODE_ENV !== "test" ? buildApp(await createRuntimeProductStore()) : undefined;

if (app) {
  app.listen({ port, host: "0.0.0.0" }).catch((error) => {
    app.log.error(error);
    process.exit(1);
  });
}

export { buildApp };
export { app };
