import pino from "pino";
import { prisma } from "@/lib/prisma";
import { encryptWhatsAppSecret } from "@/lib/whatsapp/secret";
import { usePostgresAuthState } from "@/lib/whatsapp/auth-state";

type Socket = ReturnType<typeof import("@whiskeysockets/baileys").default>;
type RuntimeState = { userId: string; socket: Socket | null; starting: boolean; stopping: boolean; retryTimer: ReturnType<typeof setTimeout> | null; pairingPhone: string | null };
const globalKey = "__promoWhatsAppRuntime";
const globalRuntime = globalThis as typeof globalThis & { [globalKey]?: RuntimeState };
const logger = pino({ level: "warn" });

function stateFor(userId: string): RuntimeState {
  const existing = globalRuntime[globalKey];
  if (existing) {
    if (existing.userId !== userId) throw new Error("Já existe uma sessão de WhatsApp ativa neste serviço.");
    return existing;
  }
  const created: RuntimeState = { userId, socket: null, starting: false, stopping: false, retryTimer: null, pairingPhone: null };
  globalRuntime[globalKey] = created;
  return created;
}

async function syncGroups(userId: string, socket: Socket, connectionId: string) {
  const groups = await socket.groupFetchAllParticipating();
  for (const [jid, metadata] of Object.entries(groups)) {
    if (!jid.endsWith("@g.us")) continue;
    const name = typeof metadata.subject === "string" ? metadata.subject.trim().slice(0, 100) : "";
    if (!name) continue;
    const existing = await prisma.whatsAppGroup.findFirst({ where: { userId, whatsappJid: jid }, select: { id: true } });
    if (existing) {
      await prisma.whatsAppGroup.update({ where: { id: existing.id }, data: { name, source: "WHATSAPP_SYNC", active: true } });
    } else {
      await prisma.whatsAppGroup.create({ data: { userId, whatsappJid: jid, name, source: "WHATSAPP_SYNC", active: true } });
    }
  }
  await prisma.whatsAppConnection.update({ where: { id: connectionId }, data: { groupSyncCompletedAt: new Date(), groupSyncError: null } });
}

async function run(userId: string, phone: string | null) {
  const runtime = stateFor(userId);
  if (runtime.starting || runtime.socket) return;
  runtime.starting = true;
  runtime.stopping = false;
  runtime.pairingPhone = phone;
  try {
    console.info("[WhatsApp] Inicializando biblioteca de conexão.");
    const { default: makeWASocket, DisconnectReason } = await import("@whiskeysockets/baileys");
    const connection = await prisma.whatsAppConnection.upsert({
      where: { userId }, create: { userId, status: "CONNECTING" },
      update: { status: "CONNECTING", lastError: null },
      select: { id: true },
    });
    const { state, saveCreds } = await usePostgresAuthState(userId);
    const socket = makeWASocket({
      auth: state,
      logger,
      printQRInTerminal: false,
      markOnlineOnConnect: false,
      syncFullHistory: false,
      browser: ["Promo IA", "Chrome", "1.0.0"],
    });
    runtime.socket = socket;
    runtime.starting = false;
    console.info("[WhatsApp] Socket criado; aguardando atualização de conexão.");
    socket.ev.on("creds.update", () => { void saveCreds().catch(async () => {
      await prisma.whatsAppConnection.update({ where: { id: connection.id }, data: { status: "ERROR", lastError: "Não foi possível salvar a sessão com segurança." } }).catch(() => undefined);
    }); });
    socket.ev.on("connection.update", update => {
      if (update.qr) console.info("[WhatsApp] Evento de QR Code recebido.");
      if (update.connection) console.info("[WhatsApp] Estado de conexão:", update.connection);
      if (update.qr && !runtime.pairingPhone) {
        void prisma.whatsAppConnection.update({ where: { id: connection.id }, data: { status: "QR_PENDING", encryptedQr: encryptWhatsAppSecret(update.qr), pairingCodeEncrypted: null, lastError: null } }).catch(() => undefined);
      }
      if (update.connection === "open") {
        runtime.pairingPhone = null;
        void prisma.whatsAppConnection.update({
          where: { id: connection.id },
          data: { status: "CONNECTED", encryptedQr: null, pairingCodeEncrypted: null, pairingPhoneRequested: null, phoneNumber: socket.user?.id?.split(":")[0] ?? null, displayName: socket.user?.name ?? null, lastConnectedAt: new Date(), lastError: null },
        }).catch(() => undefined);
      }
      if (update.connection === "close") {
        const code = (update.lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)?.output?.statusCode;
        const loggedOut = code === DisconnectReason.loggedOut;
        runtime.socket = null;
        void prisma.whatsAppConnection.update({
          where: { id: connection.id },
          data: { status: loggedOut ? "DISCONNECTED" : "RECONNECTING", encryptedQr: null, lastError: loggedOut ? "A sessão foi encerrada pelo WhatsApp. Vincule novamente." : "A conexão caiu. O serviço tentará reconectar." },
        }).catch(() => undefined);
        if (!loggedOut && !runtime.stopping) {
          runtime.retryTimer = setTimeout(() => { void run(userId, null); }, 5000);
        }
      }
    });
    if (phone && !state.creds.registered) {
      setTimeout(async () => {
        if (runtime.socket !== socket || socket.user) return;
        try {
          const code = await socket.requestPairingCode(phone);
          await prisma.whatsAppConnection.update({ where: { id: connection.id }, data: { status: "PAIRING_CODE_PENDING", pairingCodeEncrypted: encryptWhatsAppSecret(code), lastError: null } });
        } catch (error) {
          console.error("[WhatsApp] Falha ao gerar código de vinculação:", error);
          await prisma.whatsAppConnection.update({ where: { id: connection.id }, data: { status: "ERROR", lastError: "Não foi possível gerar o código. Tente novamente." } }).catch(() => undefined);
        }
      }, 5000);
    }
    const syncTimer = setInterval(async () => {
      try {
        if (runtime.socket !== socket || !socket.user) return;
        const pending = await prisma.whatsAppConnection.findUnique({ where: { id: connection.id }, select: { groupSyncRequestedAt: true, groupSyncCompletedAt: true } });
        if (pending?.groupSyncRequestedAt && (!pending.groupSyncCompletedAt || pending.groupSyncCompletedAt < pending.groupSyncRequestedAt)) {
          await syncGroups(userId, socket, connection.id);
        }
      } catch (error) {
        console.error("[WhatsApp] Falha ao sincronizar grupos:", error);
        await prisma.whatsAppConnection.update({ where: { id: connection.id }, data: { groupSyncError: "Não foi possível sincronizar os grupos. Tente novamente." } }).catch(() => undefined);
      }
    }, 5000);
    socket.ev.on("connection.update", update => { if (update.connection === "close") clearInterval(syncTimer); });
  } catch (error) {
    runtime.starting = false;
    runtime.socket = null;
    console.error("[WhatsApp] Falha ao iniciar runtime:", error instanceof Error ? error.message : "erro desconhecido");
    await prisma.whatsAppConnection.update({ where: { userId }, data: { status: "ERROR", lastError: "Não foi possível iniciar o serviço de conexão do WhatsApp." } }).catch(() => undefined);
    throw error;
  }
}

export async function startWhatsAppConnection(userId: string, phone: string | null = null) {
  const runtime = stateFor(userId);
  if (runtime.retryTimer) { clearTimeout(runtime.retryTimer); runtime.retryTimer = null; }
  await run(userId, phone);
}

export async function requestWhatsAppGroupSync(userId: string) {
  const runtime = stateFor(userId);
  if (!runtime.socket?.user) throw new Error("WhatsApp ainda não está conectado neste serviço. Reconecte e tente novamente.");
  const connection = await prisma.whatsAppConnection.findUnique({ where: { userId }, select: { id: true } });
  if (!connection) throw new Error("Conexão do WhatsApp não encontrada.");
  await syncGroups(userId, runtime.socket, connection.id);
}
