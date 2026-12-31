import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";

function encryptionKey(): Buffer {
  const encoded = process.env.WHATSAPP_SESSION_ENCRYPTION_KEY;
  if (!encoded) throw new Error("WHATSAPP_SESSION_ENCRYPTION_KEY não configurada.");
  const key = Buffer.from(encoded, "base64");
  if (key.length !== 32) throw new Error("WHATSAPP_SESSION_ENCRYPTION_KEY precisa conter 32 bytes em base64.");
  return key;
}

const replacer = (_key: string, value: unknown) => {
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) {
    return { type: "Buffer", data: Buffer.from(value).toString("base64") };
  }
  return value;
};

const reviver = (_key: string, value: unknown) => {
  if (value && typeof value === "object" && "type" in value && value.type === "Buffer" && "data" in value && typeof value.data === "string") {
    return Buffer.from(value.data, "base64");
  }
  return value;
};

export function encryptWhatsAppSecret(value: unknown): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, encryptionKey(), iv);
  const plaintext = Buffer.from(JSON.stringify(value, replacer), "utf8");
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return [iv, cipher.getAuthTag(), ciphertext].map((part) => part.toString("base64")).join(".");
}

export function decryptWhatsAppSecret<T>(value: string): T {
  const [ivPart, tagPart, ciphertextPart] = value.split(".");
  if (!ivPart || !tagPart || !ciphertextPart) throw new Error("Registro de autenticação do WhatsApp inválido.");
  const decipher = createDecipheriv(ALGORITHM, encryptionKey(), Buffer.from(ivPart, "base64"));
  decipher.setAuthTag(Buffer.from(tagPart, "base64"));
  const plaintext = Buffer.concat([decipher.update(Buffer.from(ciphertextPart, "base64")), decipher.final()]);
  return JSON.parse(plaintext.toString("utf8"), reviver) as T;
}
