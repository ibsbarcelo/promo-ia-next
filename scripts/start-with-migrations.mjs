import { PrismaClient } from "@prisma/client";
import { spawnSync } from "node:child_process";

const baselineMigration = "20270101000000_baseline_existing_schema";
const prisma = new PrismaClient();

try {
  const [migrationTable] = await prisma.$queryRaw`
    SELECT to_regclass('public."_prisma_migrations"')::text AS table_name
  `;

  let shouldBaseline = !migrationTable?.table_name;

  if (!shouldBaseline) {
    const [row] = await prisma.$queryRaw`
      SELECT COUNT(*)::int AS count FROM public."_prisma_migrations"
    `;
    shouldBaseline = Number(row?.count ?? 0) === 0;
  }

  await prisma.$disconnect();

  if (shouldBaseline) {
    console.log("Prisma: recording baseline for the existing database schema.");
    const result = spawnSync("npx", ["prisma", "migrate", "resolve", "--applied", baselineMigration], {
      stdio: "inherit",
      env: process.env,
    });
    if (result.error) throw result.error;
    if (result.status !== 0) {
      throw new Error(`Prisma baseline failed with exit code ${result.status}`);
    }
  }

  const migration = spawnSync("npx", ["prisma", "migrate", "deploy"], {
    stdio: "inherit",
    env: process.env,
  });
  if (migration.error) throw migration.error;
  if (migration.status !== 0) {
    throw new Error(`Prisma migrate deploy failed with exit code ${migration.status}`);
  }

  const server = spawnSync("npx", ["next", "start"], {
    stdio: "inherit",
    env: process.env,
  });
  if (server.error) throw server.error;
  process.exit(server.status ?? 1);
} catch (error) {
  await prisma.$disconnect().catch(() => {});
  console.error("Startup failed:", error);
  process.exit(1);
}
