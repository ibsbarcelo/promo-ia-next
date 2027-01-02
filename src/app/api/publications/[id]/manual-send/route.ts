import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

type Context = { params: Promise<{ id: string }> };
export const dynamic = "force-dynamic";

export async function POST(_request: Request, context: Context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const { id } = await context.params;
  try {
    const publication = await prisma.publication.findFirst({ where: { id, userId: user.id } });
    if (!publication) return NextResponse.json({ error: "Publicação não encontrada." }, { status: 404 });
    if (publication.channel !== "WHATSAPP") return NextResponse.json({ error: "Esta ação é exclusiva para publicações do WhatsApp." }, { status: 400 });
    if (!["DRAFT", "APPROVED", "SCHEDULED"].includes(publication.status)) return NextResponse.json({ error: "Esta publicação não está aguardando envio manual." }, { status: 409 });
    if (publication.status === "SCHEDULED" && (!publication.scheduledAt || publication.scheduledAt.getTime() > Date.now())) return NextResponse.json({ error: "Esta oferta ainda não chegou ao horário programado." }, { status: 409 });
    const result = await prisma.publication.updateMany({ where: { id: publication.id, userId: user.id, channel: "WHATSAPP", status: publication.status }, data: { status: "SENT", scheduledAt: null } });
    if (result.count !== 1) return NextResponse.json({ error: "Esta publicação já foi atualizada. Atualize a fila para conferir o status." }, { status: 409 });
    const updated = await prisma.publication.findFirst({ where: { id: publication.id, userId: user.id } });
    if (!updated) return NextResponse.json({ error: "Publicação não encontrada após a atualização." }, { status: 404 });
    return NextResponse.json({ success: true, publication: updated });
  } catch {
    return NextResponse.json({ error: "Não foi possível marcar a publicação como enviada." }, { status: 503 });
  }
}
