import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { planAutomation } from "@/lib/automation-planner";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  try {
    const settings = await prisma.automationSettings.findUnique({
      where: { userId: user.id },
      include: { targets: { include: { group: { select: { id: true, name: true, active: true } } } } }
    });
    const publications = await prisma.publication.findMany({
      where: { userId: user.id, channel: "WHATSAPP", status: "APPROVED" },
      orderBy: [{ createdAt: "asc" }],
      take: 100,
      select: { id: true, message: true, createdAt: true, product: { select: { name: true } } }
    });
    const targets = (settings?.targets ?? []).filter(target => target.group.active).map(target => target.group);
    const queue = publications.map(item => ({
      id: item.id,
      message: item.message,
      createdAt: item.createdAt,
      productName: item.product?.name ?? null
    }));
    const plan = settings ? planAutomation({
      now: new Date(),
      settings,
      publications: queue,
      groups: targets
    }) : [];
    return NextResponse.json({
      publications: queue,
      targets,
      plan,
      settings: settings ? {
        daysOfWeek: settings.daysOfWeek,
        startTime: settings.startTime,
        endTime: settings.endTime,
        minIntervalMinutes: settings.minIntervalMinutes,
        maxIntervalMinutes: settings.maxIntervalMinutes,
        productsPerDispatch: settings.productsPerDispatch,
        groupsPerDispatch: settings.groupsPerDispatch,
        dailyMessageLimit: settings.dailyMessageLimit
      } : null,
      sendingAvailable: false
    });
  } catch {
    return NextResponse.json({ error: "Não foi possível montar a prévia da fila." }, { status: 503 });
  }
}
