import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  try {
    const connection = await prisma.whatsAppConnection.findUnique({ where: { userId: user.id }, select: { status: true } });
    if (connection?.status !== "CONNECTED") {
      return NextResponse.json({ error: "Conecte o WhatsApp antes de sincronizar os grupos." }, { status: 409 });
    }
    await prisma.whatsAppConnection.update({
      where: { userId: user.id },
      data: { groupSyncRequestedAt: new Date(), groupSyncError: null },
    });
    return NextResponse.json({ accepted: true, message: "Solicitação de sincronização registrada." }, { status: 202 });
  } catch {
    return NextResponse.json({ error: "Não foi possível solicitar a sincronização." }, { status: 503 });
  }
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  try {
    const connection = await prisma.whatsAppConnection.findUnique({
      where: { userId: user.id },
      select: { groupSyncRequestedAt: true, groupSyncCompletedAt: true, groupSyncError: true },
    });
    return NextResponse.json({
      requestedAt: connection?.groupSyncRequestedAt ?? null,
      completedAt: connection?.groupSyncCompletedAt ?? null,
      error: connection?.groupSyncError ?? null,
      pending: !!connection?.groupSyncRequestedAt && (!connection.groupSyncCompletedAt || connection.groupSyncCompletedAt < connection.groupSyncRequestedAt),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Não foi possível consultar a sincronização." }, { status: 503 });
  }
}
