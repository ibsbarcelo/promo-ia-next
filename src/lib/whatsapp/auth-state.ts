import {
  initAuthCreds,
  type AuthenticationState,
  type SignalDataTypeMap,
} from "@whiskeysockets/baileys";
import { encryptWhatsAppSecret, decryptWhatsAppSecret } from "@/lib/whatsapp/secret";
import { prisma } from "@/lib/prisma";

/**
 * Baileys auth state backed by PostgreSQL. Credentials and each Signal key
 * are encrypted independently with AES-256-GCM before being persisted.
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

  let creds: ReturnType<typeof initAuthCreds>;
  if (connection.encryptedAuthState) {
    try {
      creds = decryptWhatsAppSecret<ReturnType<typeof initAuthCreds>>(connection.encryptedAuthState);
    } catch {
      // The user has not linked a WhatsApp account yet; discard only the
      // unusable test session and retain products, posts, and group records.
      await prisma.$transaction([
        prisma.whatsAppAuthKey.deleteMany({ where: { connectionId: connection.id } }),
        prisma.whatsAppConnection.update({
          where: { id: connection.id },
          data: {
            encryptedAuthState: null,
            encryptedQr: null,
            pairingCodeEncrypted: null,
            pairingPhoneRequested: null,
            status: "DISCONNECTED",
            lastError: null,
          },
        }),
      ]);
      creds = initAuthCreds();
      console.warn("[WhatsApp] Sessão de teste inválida reinicializada; os demais dados foram preservados.");
    }
  } else {
    creds = initAuthCreds();
  }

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
