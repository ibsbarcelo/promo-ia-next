import {
  BufferJSON,
  initAuthCreds,
  type AuthenticationState,
  type SignalDataTypeMap,
} from "@whiskeysockets/baileys";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";

const ALGORITHM = "aes-256-gcm";

function encryptionKey(): Buffer {
  const encoded = process.env.WHATSAPP_SESSION_ENCRYPTION_KEY;
  if (!encoded) {
    throw new Error("WHATSAPP_SESSION_ENCRYPTION_KEY não configurada.");
  }

  const key = Buffer.from(encoded, "base64");
  if (key.length !== 32) {
    throw new Error("WHATSAPP_SESSION_ENCRYPTION_KEY precisa conter 32 bytes em base64.");
  }
  return key;
}

export function encryptWhatsAppSecret(value: unknown): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, encryptionKey(), iv);
  const plaintext = Buffer.from(JSON.stringify(value, BufferJSON.replacer), "utf8");
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();

  return [iv, tag, ciphertext].map((part) => part.toString("base64")).join(".");
}

export function decryptWhatsAppSecret<T>(value: string): T {
  const [ivPart, tagPart, ciphertextPart] = value.split(".");
  if (!ivPart || !tagPart || !ciphertextPart) {
    throw new Error("Registro de autenticação do WhatsApp inválido.");
  }

  const decipher = createDecipheriv(
    ALGORITHM,
    encryptionKey(),
    Buffer.from(ivPart, "base64"),
  );
  decipher.setAuthTag(Buffer.from(tagPart, "base64"));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(ciphertextPart, "base64")),
    decipher.final(),
  ]);

  return JSON.parse(plaintext.toString("utf8"), BufferJSON.reviver) as T;
}

/**
 * Baileys auth state backed by PostgreSQL. Credentials and each Signal key
 * are encrypted independently with AES-256-GCM before being persisted.
 * The encryption key must be supplied only as a server-side environment secret.
 */
export async function usePostgresAuthState(
  userId: string,
): Promise<{ state: AuthenticationState; saveCreds: () => Promise<void> }> {
  const connection = await prisma.whatsAppConnection.upsert({
    where: { userId },
    create: { userId, status: "DISCONNECTED" },
    update: {},
    select: { id: true, encryptedAuthState: true },
  });

  const creds = connection.encryptedAuthState
    ? decryptWhatsAppSecret<ReturnType<typeof initAuthCreds>>(connection.encryptedAuthState)
    : initAuthCreds();

  const keys: AuthenticationState["keys"] = {
    get: async <T extends keyof SignalDataTypeMap>(
      type: T,
      ids: string[],
    ): Promise<{ [id: string]: SignalDataTypeMap[T] }> => {
      if (ids.length === 0) return {};
      const rows = await prisma.whatsAppAuthKey.findMany({
        where: {
          connectionId: connection.id,
          keyType: String(type),
          keyId: { in: ids },
        },
        select: { keyId: true, encryptedValue: true },
      });

      const result: { [id: string]: SignalDataTypeMap[T] } = {};
      for (const row of rows) {
        result[row.keyId] = decryptWhatsAppSecret<SignalDataTypeMap[T]>(row.encryptedValue);
      }
      return result;
    },

    clear: async () => {
      await prisma.whatsAppAuthKey.deleteMany({
        where: { connectionId: connection.id },
      });
    },

    listIds: async function* <T extends keyof SignalDataTypeMap>(
      type: T,
    ): AsyncIterable<string> {
      const rows = await prisma.whatsAppAuthKey.findMany({
        where: { connectionId: connection.id, keyType: String(type) },
        select: { keyId: true },
      });
      for (const row of rows) yield row.keyId;
    },

    set: async (data) => {
      for (const [type, entries] of Object.entries(data)) {
        for (const [keyId, value] of Object.entries(entries ?? {})) {
          if (value === null || value === undefined) {
            await prisma.whatsAppAuthKey.deleteMany({
              where: { connectionId: connection.id, keyType: type, keyId },
            });
            continue;
          }

          await prisma.whatsAppAuthKey.upsert({
            where: {
              connectionId_keyType_keyId: {
                connectionId: connection.id,
                keyType: type,
                keyId,
              },
            },
            create: {
              connectionId: connection.id,
              keyType: type,
              keyId,
              encryptedValue: encryptWhatsAppSecret(value),
            },
            update: { encryptedValue: encryptWhatsAppSecret(value) },
          });
        }
      }
    },
  };

  return {
    state: { creds, keys },
    saveCreds: async () => {
      await prisma.whatsAppConnection.update({
        where: { id: connection.id },
        data: { encryptedAuthState: encryptWhatsAppSecret(creds) },
      });
    },
  };
}
