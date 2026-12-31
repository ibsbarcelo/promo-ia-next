import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decryptWhatsAppSecret } from "@/lib/whatsapp/auth-state";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Informe um número de telefone válido." }, { status: 400 });
  }

  const phone = typeof body === "object" && body !== null && "phoneNumber" in body
    ? (body as { phoneNumber?: unknown }).phoneNumber
    : null;

  if (typeof phone !== "string" || !/^\+?[1-9]\d{7,14}$/.test(phone)) {
    return NextResponse.json(
      { error: "Use o telefone no formato internacional, com código do país. Exemplo: +5511999999999." },
      { status: 400 },
    );
  }

  const normalizedPhone = phone.replace(/^\+/, "");
  try {
    const current = await prisma.whatsAppConnection.findUnique({
      where: { userId: user.id },
      select: { status: true },
    });
    if (current?.status === "CONNECTED") {
      return NextResponse.json({ error: "Já existe uma conexão ativa." }, { status: 409 });
    }

    await prisma.whatsAppConnection.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        status: "PAIRING_CODE_PENDING",
        pairingPhoneRequested: normalizedPhone,
        pairingCodeEncrypted: null,
        encryptedQr: null,
        lastError: null,
      },
      update: {
        status: "PAIRING_CODE_PENDING",
        pairingPhoneRequested: normalizedPhone,
        pairingCodeEncrypted: null,
        encryptedQr: null,
        lastError: null,
      },
    });

    return NextResponse.json(
      { accepted: true, status: "PAIRING_CODE_PENDING", message: "Solicitação registrada. O serviço de WhatsApp precisa estar ativo para gerar o código." },
      { status: 202, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ error: "Não foi possível solicitar o código de vinculação." }, { status: 503 });
  }
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  try {
    const connection = await prisma.whatsAppConnection.findUnique({
      where: { userId: user.id },
      select: { status: true, pairingCodeEncrypted: true, lastError: true },
    });

    if (connection?.status === "ERROR") {
      return NextResponse.json({ ready: false, error: connection.lastError }, { status: 409 });
    }
    if (!connection?.pairingCodeEncrypted) {
      return NextResponse.json({ ready: false, code: null }, { status: 202, headers: { "Cache-Control": "no-store" } });
    }

    const code = decryptWhatsAppSecret<string>(connection.pairingCodeEncrypted);
    return NextResponse.json({ ready: true, code }, { headers: { "Cache-Control": "no-store, private" } });
  } catch {
    return NextResponse.json({ error: "Não foi possível consultar o código de vinculação." }, { status: 503 });
  }
}
