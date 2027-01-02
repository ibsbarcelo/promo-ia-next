import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { startWhatsAppConnection } from "@/lib/whatsapp/runtime";

export const dynamic = "force-dynamic";

export async function POST() {
  console.info("[WhatsApp API] Pedido de conexão recebido.");
  const user = await getCurrentUser();
  if (!user) {
    console.warn("[WhatsApp API] Pedido sem autenticação.");
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  try {
    await startWhatsAppConnection(user.id);
    console.info("[WhatsApp API] Inicialização do runtime solicitada.");
    return NextResponse.json({ accepted: true, message: "Conexão iniciada. Aguarde o QR Code." }, { status: 202, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[WhatsApp API] Falha ao iniciar conexão:", error instanceof Error ? error.message : "erro desconhecido");
    return NextResponse.json({ error: "Não foi possível iniciar a conexão do WhatsApp. Confira o status exibido na tela." }, { status: 503 });
  }
}
