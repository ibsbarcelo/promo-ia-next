import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function money(value: unknown) {
  if (value === "" || value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : NaN;
}

export async function GET() {
  try {
    const products = await prisma.product.findMany({ orderBy: { createdAt: "desc" } });
    return NextResponse.json(products);
  } catch {
    return NextResponse.json({ error: "Não foi possível carregar os produtos. Verifique a conexão com o banco de dados." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const url = String(body.url ?? "").trim();
    if (!name || !url) return NextResponse.json({ error: "Informe o nome e o link do produto." }, { status: 400 });
    let parsedUrl: URL;
    try { parsedUrl = new URL(url); } catch { return NextResponse.json({ error: "Informe um link válido." }, { status: 400 }); }
    if (!["http:", "https:"].includes(parsedUrl.protocol)) return NextResponse.json({ error: "O link precisa começar com http ou https." }, { status: 400 });
    const currentPrice = money(body.currentPrice);
    const oldPrice = money(body.oldPrice);
    const commission = money(body.commission);
    if ([currentPrice, oldPrice, commission].some(Number.isNaN)) return NextResponse.json({ error: "Os valores precisam ser números positivos." }, { status: 400 });
    if (commission !== null && commission! > 100) return NextResponse.json({ error: "A comissão não pode passar de 100%." }, { status: 400 });
    const product = await prisma.product.create({
      data: { name, url, category: String(body.category || "Outros"), currentPrice, oldPrice, commission, notes: String(body.notes || "").trim() || null }
    });
    return NextResponse.json(product, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Não foi possível salvar. Confirme se o banco está configurado." }, { status: 503 });
  }
}