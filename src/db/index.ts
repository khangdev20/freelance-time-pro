import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  _prisma: PrismaClient | undefined;
};

async function createClient(): Promise<PrismaClient> {
  const { Pool } = await import("pg");
  const { PrismaPg } = await import("@prisma/adapter-pg");

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is not set");
  }

  const pool = new Pool({ connectionString });
  const adapter = new PrismaPg(pool);
  return new PrismaClient({ adapter });
}

let clientPromise: Promise<PrismaClient> | null = null;

export function getDb(): Promise<PrismaClient> {
  if (globalForPrisma._prisma) {
    return Promise.resolve(globalForPrisma._prisma);
  }

  if (!clientPromise) {
    clientPromise = createClient().then((client) => {
      globalForPrisma._prisma = client;
      return client;
    });
  }

  return clientPromise;
}
