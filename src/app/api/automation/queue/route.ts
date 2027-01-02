import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { planAutomation } from "@/lib/automation-planner";

export const dynamic = "force-dynamic";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  try {
    const settings = await prisma.automationSettings.findUnique({
      where: { userId: user.id },
      include: { targets: { include: { group: { select: { id: true, name: true, active: true, whatsappJid: true } } } } },
    });
    if (!settings) return NextResponse.json({ error: "Salve primeiro as configurações da automação." }, { status: 409 });
    if (settings.enabled) return NextResponse.json({ error: "Pause a automação antes de reconstruir a fila." }, { status: 409 });
    const targets = settings.targets.filter((target) => target.group.active && target.group.whatsappJid).map((target) => target.group);
    if (!targets.length) return NextResponse.json({ error: "Sincronize e selecione pelo menos um grupo real do WhatsApp." }, { status: 409 });
    const publications = await prisma.publication.findMany({
      where: { userId: user.id, channel: "WHATSAPP", status: "APPROVED" },
      orderBy: { createdAt: "asc" },
      take: 100,
      select: { id: true, product: { select: { name: true } } },
    });
    if (!publications.length) return NextResponse.json({ error: "Não há publicações aprovadas para colocar na fila." }, { status: 409 });
    const plan = planAutomation({
      now: new Date(),
      settings,
      publications: publications.map((item) => ({ id: item.id, productName: item.product?.name ?? null })),
      groups: targets.map((group) => ({ id: group.id, name: group.name })),
    });
    if (!plan.length) return NextResponse.json({ error: "A configuração atual não comporta a fila nos próximos 14 dias." }, { status: 409 });
    let created = 0;
    for (const dispatch of plan) {
      const rows = dispatch.publicationIds.flatMap((publicationId) => dispatch.groups.map((group) => ({
        userId: user.id,
        publicationId,
        groupId: group.id,
        scheduledAt: new Date(dispatch.scheduledAt),
      })));
      const result = await prisma.automationDelivery.createMany({ data: rows, skipDuplicates: true });
      created += result.count;
    }
    return NextResponse.json({ ok: true, created, planned: plan.length, message: "Fila preparada. Nenhuma mensagem foi enviada." });
  } catch {
    return NextResponse.json({ error: "Não foi possível preparar a fila de envios." }, { status: 503 });
  }
}
