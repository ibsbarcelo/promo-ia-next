import makeWASocket, {
  DisconnectReason,
  fetchLatestWaWebVersion,
} from "@whiskeysockets/baileys";
import pino from "pino";
import { prisma } from "../src/lib/prisma";
import { encryptWhatsAppSecret } from "../src/lib/whatsapp/secret";
import { usePostgresAuthState } from "../src/lib/whatsapp/auth-state";

const configuredUserId = process.env.WHATSAPP_WORKER_USER_ID;
if (!configuredUserId) throw new Error("Defina WHATSAPP_WORKER_USER_ID para iniciar o worker.");
const userId: string = configuredUserId;
if (!process.env.WHATSAPP_SESSION_ENCRYPTION_KEY) {
  throw new Error("Defina WHATSAPP_SESSION_ENCRYPTION_KEY no ambiente do worker.");
}

let stopping = false;
let activeSocket: ReturnType<typeof makeWASocket> | null = null;
let resolveActiveShutdown: (() => void) | null = null;
let deliveryLoopBusy = false;

async function syncGroups(socket: ReturnType<typeof makeWASocket>, connectionId: string) {
  try {
    const groups = await socket.groupFetchAllParticipating();
    const entries = Object.entries(groups);
    for (const [jid, metadata] of entries) {
      if (!jid.endsWith("@g.us")) continue;
      const subject = typeof metadata.subject === "string" ? metadata.subject.trim() : "";
      if (!subject) continue;
      const existing = await prisma.whatsAppGroup.findFirst({
        where: { userId, whatsappJid: jid },
        select: { id: true },
      });
      if (existing) {
        await prisma.whatsAppGroup.update({
          where: { id: existing.id },
          data: { name: subject.slice(0, 100), source: "WHATSAPP_SYNC" },
        });
      } else {
        await prisma.whatsAppGroup.create({
          data: { userId, whatsappJid: jid, name: subject.slice(0, 100), source: "WHATSAPP_SYNC", active: true },
        });
      }
    }
    await prisma.whatsAppConnection.update({
      where: { id: connectionId },
      data: { groupSyncCompletedAt: new Date(), groupSyncError: null },
    });
    console.log(`[WhatsApp] sincronização de grupos concluída: ${entries.length} grupo(s) recebido(s).`);
  } catch (error) {
    console.error("[WhatsApp] falha ao sincronizar grupos:", error);
    await prisma.whatsAppConnection.update({
      where: { id: connectionId },
      data: { groupSyncError: "Não foi possível sincronizar os grupos. Tente novamente." },
    }).catch(() => undefined);
  }
}

 
function recifeClock(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Recife", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { weekday, time: `${get("hour")}:${get("minute")}` };
}

async function processDeliveries(socket: ReturnType<typeof makeWASocket>) {
  if (deliveryLoopBusy || !socket.user || stopping) return;
  deliveryLoopBusy = true;
  try {
    const settings = await prisma.automationSettings.findUnique({
      where: { userId },
      include: { targets: { select: { groupId: true } } },
    });
    if (!settings?.enabled || settings.targets.length === 0) return;
    const now = new Date();
    const clock = recifeClock(now);
    if (!settings.daysOfWeek.includes(clock.weekday) || clock.time < settings.startTime || clock.time > settings.endTime) return;

    const dayStart = new Date(now);
    const localDate = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Recife", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
    const [year, month, day] = localDate.split("-").map(Number);
    const midnightUtc = Date.UTC(year, month - 1, day, 3, 0, 0);
    dayStart.setTime(midnightUtc);
    const sentToday = await prisma.automationDelivery.count({
      where: { userId, status: "SENT", sentAt: { gte: dayStart } },
    });
    if (sentToday >= settings.dailyMessageLimit) return;
    const latestSent = await prisma.automationDelivery.findFirst({
      where: { userId, status: "SENT", sentAt: { not: null } },
      orderBy: { sentAt: "desc" },
      select: { sentAt: true },
    });
    if (latestSent?.sentAt && now.getTime() - latestSent.sentAt.getTime() < settings.minIntervalMinutes * 60_000) return;

    const delivery = await prisma.automationDelivery.findFirst({
      where: {
        userId,
        status: "PENDING",
        scheduledAt: { lte: now },
        group: { active: true, whatsappJid: { not: null }, id: { in: settings.targets.map((target) => target.groupId) } },
        publication: { status: { in: ["APPROVED", "SCHEDULED"] }, channel: "WHATSAPP" },
      },
      orderBy: [{ scheduledAt: "asc" }, { createdAt: "asc" }],
      include: { publication: { select: { message: true } }, group: { select: { whatsappJid: true } } },
    });
    if (!delivery?.group.whatsappJid) return;
    const claimed = await prisma.automationDelivery.updateMany({
      where: { id: delivery.id, status: "PENDING" },
      data: { status: "SENDING", attempts: { increment: 1 }, lastAttemptAt: now, errorMessage: null },
    });
    if (claimed.count !== 1) return;
    try {
      await socket.sendMessage(delivery.group.whatsappJid, { text: delivery.publication.message });
      await prisma.automationDelivery.update({
        where: { id: delivery.id },
        data: { status: "SENT", sentAt: new Date(), errorMessage: null },
      });
      console.log("[WhatsApp] entrega enviada para grupo autorizado:", delivery.group.whatsappJid);
    } catch (error) {
      console.error("[WhatsApp] falha no envio da entrega:", error);
      await prisma.automationDelivery.update({
        where: { id: delivery.id },
        data: { status: "FAILED", errorMessage: "O WhatsApp não confirmou o envio. Revise a conexão antes de tentar novamente." },
      });
    }
  } finally {
    deliveryLoopBusy = false;
  }
}

async function runConnection(): Promise<boolean> {
  const connection = await prisma.whatsAppConnection.upsert({
    where: { userId },
    create: { userId, status: "CONNECTING" },
    update: { status: "CONNECTING", lastError: null },
    select: { id: true },
  });
  const { state, saveCreds } = await usePostgresAuthState(userId);
  const waWebVersion = await fetchLatestWaWebVersion({});
  if (!waWebVersion.isLatest) {
    throw new Error("Não foi possível consultar a versão atual do WhatsApp Web; conexão interrompida para evitar erro 405.");
  }
  console.log("[WhatsApp] versão atual do WhatsApp Web carregada:", waWebVersion.version.join("."));
  let lastPairingRequest: string | null = null;
  let lastGroupSyncRequest: number | null = null;
  const socket = makeWASocket({
    auth: state,
    version: waWebVersion.version,
    logger: pino({ level: "warn" }),
    printQRInTerminal: false,
    markOnlineOnConnect: false,
    syncFullHistory: false,
  });
  activeSocket = socket;
  let resolveClosed!: (shouldRetry: boolean) => void;
  const closed = new Promise<boolean>((resolve) => { resolveClosed = resolve; });
  resolveActiveShutdown = () => resolveClosed(false);

  const pairingPoll = setInterval(async () => {
    try {
      const pending = await prisma.whatsAppConnection.findUnique({
        where: { id: connection.id },
        select: { pairingPhoneRequested: true, status: true, groupSyncRequestedAt: true, groupSyncCompletedAt: true },
      });
      const phone = pending?.pairingPhoneRequested;
      if (phone && phone !== lastPairingRequest && pending?.status === "PAIRING_CODE_PENDING") {
        lastPairingRequest = phone;
        console.log("[WhatsApp] solicitando código de vinculação.");
        const code = await socket.requestPairingCode(phone);
        await prisma.whatsAppConnection.update({
          where: { id: connection.id },
          data: { pairingCodeEncrypted: encryptWhatsAppSecret(code), lastError: null },
        });
      }
      if (socket.user) await processDeliveries(socket);
      if (pending?.groupSyncRequestedAt && pending.groupSyncRequestedAt.getTime() !== lastGroupSyncRequest
        && (!pending.groupSyncCompletedAt || pending.groupSyncCompletedAt < pending.groupSyncRequestedAt)
        && socket.user) {
        lastGroupSyncRequest = pending.groupSyncRequestedAt.getTime();
        await syncGroups(socket, connection.id);
      }
    } catch (error) {
      console.error("[WhatsApp] falha ao processar solicitação:", error);
      await prisma.whatsAppConnection.update({
        where: { id: connection.id },
        data: { lastError: "Não foi possível processar a solicitação do WhatsApp." },
      }).catch(() => undefined);
    }
  }, 5000);

  socket.ev.on("creds.update", async () => {
    try { await saveCreds(); }
    catch {
      await prisma.whatsAppConnection.update({
        where: { id: connection.id },
        data: { status: "ERROR", lastError: "Não foi possível salvar a sessão com segurança." },
      });
    }
  });

  socket.ev.on("connection.update", async (update) => {
    if (update.qr) {
      await prisma.whatsAppConnection.update({
        where: { id: connection.id },
        data: { status: "QR_PENDING", encryptedQr: encryptWhatsAppSecret(update.qr), lastError: null },
      });
    }
    if (update.connection === "open") {
      await prisma.whatsAppConnection.update({
        where: { id: connection.id },
        data: {
          status: "CONNECTED", encryptedQr: null, pairingCodeEncrypted: null,
          pairingPhoneRequested: null, phoneNumber: socket.user?.id?.split(":")[0] ?? null,
          displayName: socket.user?.name ?? null, lastConnectedAt: new Date(), lastError: null,
        },
      });
    }
    if (update.connection === "close") {
      console.error("[WhatsApp] conexão encerrada:", update.lastDisconnect?.error ?? "sem detalhe");
      const statusCode = (update.lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)?.output?.statusCode;
      const loggedOut = statusCode === DisconnectReason.loggedOut;
      await prisma.whatsAppConnection.update({
        where: { id: connection.id },
        data: {
          status: loggedOut ? "DISCONNECTED" : stopping ? "DISCONNECTED" : "RECONNECTING",
          encryptedQr: null,
          lastError: loggedOut ? "A sessão foi encerrada pelo WhatsApp. É necessário vincular novamente."
            : stopping ? null : "A conexão caiu. O serviço tentará reconectar automaticamente.",
        },
      }).catch(() => undefined);
      resolveClosed(!loggedOut && !stopping);
    }
  });

  const shouldRetry = await closed;
  clearInterval(pairingPoll);
  if (activeSocket === socket) activeSocket = null;
  resolveActiveShutdown = null;
  return shouldRetry;
}

async function main() {
  const shutdown = () => { stopping = true; activeSocket?.end(undefined); resolveActiveShutdown?.(); };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
  try {
    let retry = true;
    while (!stopping && retry) {
      try { retry = await runConnection(); }
      catch (error) {
        console.error("[WhatsApp] falha no worker:", error);
        await prisma.whatsAppConnection.updateMany({
          where: { userId },
          data: { status: stopping ? "DISCONNECTED" : "ERROR", lastError: "O serviço de conexão encontrou uma falha. Tentará novamente se possível." },
        }).catch(() => undefined);
        retry = !stopping;
      }
      if (retry && !stopping) await new Promise((resolve) => setTimeout(resolve, 5000));
    }
  } finally {
    await prisma.whatsAppConnection.updateMany({
      where: { userId },
      data: { status: "DISCONNECTED", encryptedQr: null },
    }).catch(() => undefined);
    await prisma.$disconnect();
  }
}
void main().catch(async () => { await prisma.$disconnect(); process.exitCode = 1; });
