import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decryptWhatsAppSecret } from "@/lib/whatsapp/auth-state";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    const connection = await prisma.whatsAppConnection.findUnique({
      where: { userId: user.id },
      select: { status: true, encryptedQr: true, updatedAt: true },
    });

    if (!connection || connection.status !== "QR_PENDING" || !connection.encryptedQr) {
      return NextResponse.json(
        { available: false, qr: null, message: "Nenhum QR Code está aguardando leitura." },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }

    const qr = decryptWhatsAppSecret<string>(connection.encryptedQr);
    return NextResponse.json(
      { available: true, qr },
      { headers: { "Cache-Control": "no-store, private" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Não foi possível recuperar o QR Code com segurança." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
