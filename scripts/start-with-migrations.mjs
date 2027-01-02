import { PrismaClient } from "@prisma/client";
import { spawn, spawnSync } from "node:child_process";

const baselineMigration = "20270101000000_baseline_existing_schema";
const prisma = new PrismaClient();

function runSync(command, args) {
  const result = spawnSync(command, args, { stdio: "inherit", env: process.env });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(" ")} failed with exit code ${result.status}`);
  }
}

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
    runSync("npx", ["prisma", "migrate", "resolve", "--applied", baselineMigration]);
  }

  runSync("npx", ["prisma", "migrate", "deploy"]);

  let worker = null;
  if (process.env.WHATSAPP_WORKER_USER_ID) {
    console.log("[WhatsApp] iniciando worker de homologação no mesmo serviço gratuito.");
    worker = spawn("npx", ["tsx", "scripts/whatsapp-worker.ts"], {
      stdio: "inherit",
      env: process.env,
    });
    worker.on("error", (error) => console.error("[WhatsApp] erro ao iniciar worker:", error));
    worker.on("exit", (code, signal) => {
      console.log(`[WhatsApp] worker encerrado (code=${code}, signal=${signal}).`);
    });
  } else {
    console.log("[WhatsApp] worker desativado: WHATSAPP_WORKER_USER_ID não configurado.");
  }

  const server = spawn("npx", ["next", "start"], { stdio: "inherit", env: process.env });
  const shutdown = () => {
    worker?.kill("SIGTERM");
    server.kill("SIGTERM");
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);

  server.on("error", (error) => {
    console.error("Next.js failed to start:", error);
    worker?.kill("SIGTERM");
    process.exitCode = 1;
  });
  server.on("exit", (code, signal) => {
    worker?.kill("SIGTERM");
    process.exit(signal ? 1 : (code ?? 1));
  });
} catch (error) {
  await prisma.$disconnect().catch(() => {});
  console.error("Startup failed:", error);
  process.exit(1);
}
