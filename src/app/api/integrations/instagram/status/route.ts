import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
export const dynamic = "force-dynamic";
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const connection = await prisma.instagramConnection.findUnique({ where: { userId: user.id }, select: { username: true, instagramAccountId: true, connectedAt: true } });
  return NextResponse.json({ connected: Boolean(connection), connection });
}