import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try { return NextResponse.json(await prisma.messageTemplate.findMany({orderBy:{updatedAt:"desc"}})); }
  catch { return NextResponse.json({error:"Não foi possível carregar os modelos."},{status:503}); }
}

export async function POST(request:NextRequest) {
  try {
    const body=await request.json();
    const name=String(body.name??"").trim(), content=String(body.content??"").trim();
    if(!name||!content) return NextResponse.json({error:"Informe o nome e o conteúdo do modelo."},{status:400});
    if(name.length>80||content.length>5000) return NextResponse.json({error:"Confira o tamanho dos campos."},{status:400});
    return NextResponse.json(await prisma.messageTemplate.create({data:{name,content}}),{status:201});
  } catch { return NextResponse.json({error:"Não foi possível salvar o modelo."},{status:503}); }
}