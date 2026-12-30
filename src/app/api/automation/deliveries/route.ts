import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  try {
    const deliveries = await prisma.automationDelivery.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        status: true,
        attempts: true,
        sentAt: true,
        lastAttemptAt: true,
        errorMessage: true,
        createdAt: true,
        publication: { select: { id: true, message: true, product: { select: { name: true } } } },
        group: { select: { id: true, name: true } }
      }
    });
    return NextResponse.json({ deliveries });
  } catch {
    return NextResponse.json({ error: "Não foi possível carregar o histórico de envios." }, { status: 503 });
  }
}
