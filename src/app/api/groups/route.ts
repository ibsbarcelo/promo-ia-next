import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  try {
    const groups = await prisma.whatsAppGroup.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" }
    });
    return NextResponse.json(groups);
  } catch {
    return NextResponse.json({ error: "Não foi possível carregar os grupos." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const inviteUrl = String(body.inviteUrl ?? "").trim();
    const notes = String(body.notes ?? "").trim();
    if (name.length < 2 || name.length > 100) {
      return NextResponse.json({ error: "O nome deve ter entre 2 e 100 caracteres." }, { status: 400 });
    }
    if (inviteUrl) {
      let parsed: URL;
      try { parsed = new URL(inviteUrl); } catch {
        return NextResponse.json({ error: "Informe um link de convite válido." }, { status: 400 });
      }
      if (parsed.protocol !== "https:" || parsed.hostname !== "chat.whatsapp.com") {
        return NextResponse.json({ error: "Use um link de convite do WhatsApp." }, { status: 400 });
      }
    }
    if (notes.length > 500) return NextResponse.json({ error: "As observações podem ter até 500 caracteres." }, { status: 400 });
    const group = await prisma.whatsAppGroup.create({
      data: { userId: user.id, name, inviteUrl: inviteUrl || null, notes: notes || null }
    });
    return NextResponse.json(group, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Não foi possível salvar o grupo." }, { status: 503 });
  }
}
