import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { startWhatsAppConnection } from "@/lib/whatsapp/runtime";

export const dynamic = "force-dynamic";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  try {
    await startWhatsAppConnection(user.id);
    return NextResponse.json({ accepted: true, message: "Conexão iniciada. Aguarde o QR Code." }, { status: 202, headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Não foi possível iniciar a conexão do WhatsApp." }, { status: 503 });
  }
}
