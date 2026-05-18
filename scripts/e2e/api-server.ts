process.env.NODE_ENV = "test";

const [{ buildApp }, { createPrismaProductStore }] = await Promise.all([import("../../apps/api/src/main"), import("../../apps/api/src/product-store/prisma-product-store")]);

const port = Number(process.env.PLANBEE_API_PORT ?? 4000);
const app = buildApp(await createPrismaProductStore());

await app.listen({ port, host: "127.0.0.1" });

async function shutdown(): Promise<void> {
  await app.close();
  process.exit(0);
}

process.once("SIGINT", () => void shutdown());
process.once("SIGTERM", () => void shutdown());
