import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
const defaults = { enabled: false, daysOfWeek: [1,2,3,4,5,6,0], startTime: "09:00", endTime: "21:00", minIntervalMinutes: 60, maxIntervalMinutes: 120, productsPerDispatch: 1, groupsPerDispatch: 1, dailyMessageLimit: 10 };
const validTime = (value: unknown) => typeof value === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
const inRange = (value: unknown, min: number, max: number) => Number.isInteger(value) && Number(value) >= min && Number(value) <= max;

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  try {
    const [settings, groups] = await Promise.all([
      prisma.automationSettings.findUnique({ where: { userId: user.id }, include: { targets: { select: { groupId: true } } } }),
      prisma.whatsAppGroup.findMany({ where: { userId: user.id, active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } })
    ]);
    return NextResponse.json({
      settings: settings ? { enabled: settings.enabled, daysOfWeek: settings.daysOfWeek, startTime: settings.startTime, endTime: settings.endTime, minIntervalMinutes: settings.minIntervalMinutes, maxIntervalMinutes: settings.maxIntervalMinutes, productsPerDispatch: settings.productsPerDispatch, groupsPerDispatch: settings.groupsPerDispatch, dailyMessageLimit: settings.dailyMessageLimit, targetGroupIds: settings.targets.map(x => x.groupId) } : { ...defaults, targetGroupIds: [] },
      groups
    });
  } catch { return NextResponse.json({ error: "Não foi possível carregar a automação." }, { status: 503 }); }
}

export async function PUT(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  try {
    const body = await request.json();
    const days = body.daysOfWeek;
    const ids = body.targetGroupIds;
    if (!Array.isArray(days) || days.length < 1 || days.length > 7 || days.some((d: unknown) => !Number.isInteger(d) || Number(d) < 0 || Number(d) > 6) || new Set(days).size !== days.length)
      return NextResponse.json({ error: "Selecione de 1 a 7 dias válidos." }, { status: 400 });
    if (!validTime(body.startTime) || !validTime(body.endTime) || body.startTime >= body.endTime)
      return NextResponse.json({ error: "Informe horários válidos; o início deve ser anterior ao fim." }, { status: 400 });
    if (!inRange(body.minIntervalMinutes, 5, 1440) || !inRange(body.maxIntervalMinutes, 5, 1440) || body.minIntervalMinutes > body.maxIntervalMinutes)
      return NextResponse.json({ error: "O intervalo máximo deve ser igual ou maior que o mínimo (5 a 1.440 minutos)." }, { status: 400 });
    if (!inRange(body.productsPerDispatch, 1, 20) || !inRange(body.groupsPerDispatch, 1, 50) || !inRange(body.dailyMessageLimit, 1, 500))
      return NextResponse.json({ error: "Revise as quantidades: produtos (1–20), grupos (1–50) e limite diário (1–500)." }, { status: 400 });
    if (!Array.isArray(ids) || ids.length > 100 || ids.some((id: unknown) => typeof id !== "string") || new Set(ids).size !== ids.length)
      return NextResponse.json({ error: "Selecione destinos válidos." }, { status: 400 });
    if (body.enabled === true) return NextResponse.json({ error: "A automação ainda não pode ser ativada: o envio pelo WhatsApp não está conectado." }, { status: 409 });
    const owned = await prisma.whatsAppGroup.findMany({ where: { userId: user.id, active: true, id: { in: ids } }, select: { id: true } });
    if (owned.length !== ids.length) return NextResponse.json({ error: "Um ou mais grupos não pertencem à sua conta ou estão inativos." }, { status: 400 });
    const saved = await prisma.$transaction(async tx => {
      const row = await tx.automationSettings.upsert({
        where: { userId: user.id },
        create: { userId: user.id, ...defaults, daysOfWeek: days, startTime: body.startTime, endTime: body.endTime, minIntervalMinutes: body.minIntervalMinutes, maxIntervalMinutes: body.maxIntervalMinutes, productsPerDispatch: body.productsPerDispatch, groupsPerDispatch: body.groupsPerDispatch, dailyMessageLimit: body.dailyMessageLimit },
        update: { enabled: false, daysOfWeek: days, startTime: body.startTime, endTime: body.endTime, minIntervalMinutes: body.minIntervalMinutes, maxIntervalMinutes: body.maxIntervalMinutes, productsPerDispatch: body.productsPerDispatch, groupsPerDispatch: body.groupsPerDispatch, dailyMessageLimit: body.dailyMessageLimit }
      });
      await tx.automationGroupTarget.deleteMany({ where: { settingsId: row.id } });
      if (ids.length) await tx.automationGroupTarget.createMany({ data: ids.map((groupId: string) => ({ settingsId: row.id, groupId })) });
      return row;
    });
    return NextResponse.json({ ok: true, enabled: saved.enabled });
  } catch { return NextResponse.json({ error: "Não foi possível salvar as configurações." }, { status: 503 }); }
}
