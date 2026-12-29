import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: Context) {
  const { id } = await context.params;
  try {
    const body = await request.json();
    const data: Record<string, unknown> = {};
    for (const key of ["name", "url", "category", "notes"] as const) {
      if (key in body) data[key] = body[key] === null ? null : String(body[key]).trim();
    }
    for (const key of ["currentPrice", "oldPrice", "commission"] as const) {
      if (key in body) {
        const value = body[key] === "" || body[key] === null ? null : Number(body[key]);
        if (value !== null && (!Number.isFinite(value) || value < 0 || (key === "commission" && value > 100))) {
          return NextResponse.json({ error: "Confira os valores informados." }, { status: 400 });
        }
        data[key] = value;
      }
    }
    const product = await prisma.product.update({ where: { id }, data });
    return NextResponse.json(product);
  } catch {
    return NextResponse.json({ error: "Não foi possível atualizar o produto." }, { status: 404 });
  }
}

export async function DELETE(_request: NextRequest, context: Context) {
  const { id } = await context.params;
  try {
    await prisma.product.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Produto não encontrado." }, { status: 404 });
  }
}