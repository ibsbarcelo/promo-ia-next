import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const cloudinaryUrl = process.env.CLOUDINARY_URL;
  if (!cloudinaryUrl) {
    return NextResponse.json({ error: "O armazenamento de imagens ainda não está configurado." }, { status: 503 });
  }

  try {
    const credentials = new URL(cloudinaryUrl);
    const cloudName = credentials.hostname;
    const apiKey = credentials.username;
    const apiSecret = decodeURIComponent(credentials.password);
    if (credentials.protocol !== "cloudinary:" || !cloudName || !apiKey || !apiSecret) {
      throw new Error("CLOUDINARY_URL inválida");
    }

    const incoming = await request.formData();
    const file = incoming.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Selecione uma imagem para enviar." }, { status: 400 });
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json({ error: "Use uma imagem JPG, PNG ou WebP." }, { status: 400 });
    }
    if (file.size <= 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "A imagem deve ter até 10 MB." }, { status: 400 });
    }

    const timestamp = Math.floor(Date.now() / 1000).toString();
    const signature = createHash("sha1").update(`folder=promo-ia/publicacoes&timestamp=${timestamp}${apiSecret}`).digest("hex");
    const upload = new FormData();
    upload.append("file", file, file.name);
    upload.append("api_key", apiKey);
    upload.append("timestamp", timestamp);
    upload.append("signature", signature);
    upload.append("folder", "promo-ia/publicacoes");

    const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
      method: "POST",
      body: upload,
      cache: "no-store",
    });
    const result = await response.json();
    if (!response.ok || !result.secure_url) {
      return NextResponse.json({ error: result?.error?.message || "O Cloudinary não conseguiu armazenar a imagem." }, { status: 502 });
    }

    return NextResponse.json({ url: result.secure_url, width: result.width, height: result.height, format: result.format });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("CLOUDINARY_URL")) {
      return NextResponse.json({ error: "A configuração do Cloudinary no servidor é inválida. Confira a variável CLOUDINARY_URL." }, { status: 503 });
    }
    return NextResponse.json({ error: "Não foi possível enviar a imagem. Tente novamente." }, { status: 500 });
  }
}
