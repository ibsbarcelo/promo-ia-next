import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requestWhatsAppGroupSync } from "@/lib/whatsapp/runtime";

export const dynamic = "force-dynamic";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  try {
    const connection = await prisma.whatsAppConnection.findUnique({ where: { userId: user.id }, select: { status: true } });
    if (connection?.status !== "CONNECTED") return NextResponse.json({ error: "Conecte o WhatsApp antes de sincronizar os grupos." }, { status: 409 });
    await requestWhatsAppGroupSync(user.id);
    return NextResponse.json({ accepted: true, message: "Grupos sincronizados." }, { status: 200 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Não foi possível sincronizar os grupos." }, { status: 503 });
  }
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  try {
    const connection = await prisma.whatsAppConnection.findUnique({ where: { userId: user.id }, select: { groupSyncRequestedAt: true, groupSyncCompletedAt: true, groupSyncError: true } });
    return NextResponse.json({
      requestedAt: connection?.groupSyncRequestedAt ?? null,
      completedAt: connection?.groupSyncCompletedAt ?? null,
      error: connection?.groupSyncError ?? null,
      pending: !!connection?.groupSyncRequestedAt && (!connection.groupSyncCompletedAt || connection.groupSyncCompletedAt < connection.groupSyncRequestedAt),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch { return NextResponse.json({ error: "Não foi possível consultar a sincronização." }, { status: 503 }); }
}
