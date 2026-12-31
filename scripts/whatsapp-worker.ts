import makeWASocket, {
  DisconnectReason,
} from "@whiskeysockets/baileys";
import pino from "pino";
import { prisma } from "../src/lib/prisma";
import {
  encryptWhatsAppSecret,
  usePostgresAuthState,
} from "../src/lib/whatsapp/auth-state";

const configuredUserId = process.env.WHATSAPP_WORKER_USER_ID;

if (!configuredUserId) {
  throw new Error("Defina WHATSAPP_WORKER_USER_ID para iniciar o worker.");
}
const userId: string = configuredUserId;
if (!process.env.WHATSAPP_SESSION_ENCRYPTION_KEY) {
  throw new Error("Defina WHATSAPP_SESSION_ENCRYPTION_KEY no ambiente do worker.");
}

let stopping = false;

async function start() {
  const connection = await prisma.whatsAppConnection.upsert({
    where: { userId },
    create: { userId, status: "CONNECTING" },
    update: { status: "CONNECTING", lastError: null },
    select: { id: true },
  });

  const { state, saveCreds } = await usePostgresAuthState(userId);
  let lastPairingRequest: string | null = null;
  const socket = makeWASocket({
    auth: state,
    logger: pino({ level: "silent" }),
    printQRInTerminal: false,
    markOnlineOnConnect: false,
    syncFullHistory: false,
  });

  const pairingPoll = setInterval(async () => {
    try {
      const pending = await prisma.whatsAppConnection.findUnique({
        where: { id: connection.id },
        select: { pairingPhoneRequested: true, status: true },
      });
      const phone = pending?.pairingPhoneRequested;
      if (!phone || phone === lastPairingRequest || pending?.status !== "PAIRING_CODE_PENDING") return;
      lastPairingRequest = phone;
      const code = await socket.requestPairingCode(phone);
      await prisma.whatsAppConnection.update({
        where: { id: connection.id },
        data: { pairingCodeEncrypted: encryptWhatsAppSecret(code), lastError: null },
      });
    } catch {
      await prisma.whatsAppConnection.update({
        where: { id: connection.id },
        data: { status: "ERROR", pairingPhoneRequested: null, pairingCodeEncrypted: null, lastError: "Não foi possível gerar o código de vinculação." },
      }).catch(() => undefined);
    }
  }, 2500);

  socket.ev.on("creds.update", async () => {
    try {
      await saveCreds();
    } catch {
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
        data: {
          status: "QR_PENDING",
          encryptedQr: encryptWhatsAppSecret(update.qr),
          lastError: null,
        },
      });
    }

    if (update.connection === "open") {
      await prisma.whatsAppConnection.update({
        where: { id: connection.id },
        data: {
          status: "CONNECTED",
          encryptedQr: null,
          pairingCodeEncrypted: null,
          pairingPhoneRequested: null,
          phoneNumber: socket.user?.id?.split(":")[0] ?? null,
          displayName: socket.user?.name ?? null,
          lastConnectedAt: new Date(),
          lastError: null,
        },
      });
    }

    if (update.connection === "close" && !stopping) {
      const statusCode = (update.lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)
        ?.output?.statusCode;
      const loggedOut = statusCode === DisconnectReason.loggedOut;
      await prisma.whatsAppConnection.update({
        where: { id: connection.id },
        data: {
          status: loggedOut ? "DISCONNECTED" : "RECONNECTING",
          encryptedQr: null,
          lastError: loggedOut
            ? "A sessão foi encerrada pelo WhatsApp. É necessário vincular novamente."
            : "A conexão caiu. O worker precisa ser reiniciado para tentar novamente.",
        },
      });
        process.exitCode = 1;
    }
  });

  const shutdown = async () => {
    stopping = true;
    clearInterval(pairingPoll);
    try {
      socket.end(undefined);
    } finally {
      await prisma.whatsAppConnection.update({
        where: { id: connection.id },
        data: { status: "DISCONNECTED", encryptedQr: null },
      });
      await prisma.$disconnect();
    }
  };

  process.once("SIGINT", () => void shutdown());
  process.once("SIGTERM", () => void shutdown());
}

start().catch(async () => {
  if (userId) {
    await prisma.whatsAppConnection.updateMany({
      where: { userId },
      data: { status: "ERROR", lastError: "O serviço de conexão não conseguiu iniciar." },
    }).catch(() => undefined);
  }
  await prisma.$disconnect();
  process.exitCode = 1;
});
