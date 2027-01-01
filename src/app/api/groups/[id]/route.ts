import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function DELETE(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const { id } = await context.params;
  try {
    const result = await prisma.whatsAppGroup.deleteMany({ where: { id, userId: user.id } });
    if (result.count === 0) return NextResponse.json({ error: "Grupo não encontrado." }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Não foi possível excluir o grupo." }, { status: 503 });
  }
}


export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const { id } = await context.params;
  try {
    const body = await request.json();
    if (typeof body.active !== "boolean") return NextResponse.json({ error: "Informe se o grupo deve ficar ativo ou pausado." }, { status: 400 });
    const result = await prisma.whatsAppGroup.updateMany({
      where: { id, userId: user.id },
      data: { active: body.active }
    });
    if (result.count === 0) return NextResponse.json({ error: "Grupo não encontrado." }, { status: 404 });
    const group = await prisma.whatsAppGroup.findFirst({ where: { id, userId: user.id } });
    return NextResponse.json(group);
  } catch {
    return NextResponse.json({ error: "Não foi possível atualizar o grupo." }, { status: 503 });
  }
}
