import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
export const dynamic = "force-dynamic";
export async function GET() {
 const user=await getCurrentUser(); if(!user)return NextResponse.json({error:"Não autenticado."},{status:401});
 try { return NextResponse.json(await prisma.publication.findMany({where:{userId:user.id},orderBy:[{scheduledAt:"asc"},{createdAt:"desc"}]})); }
 catch { return NextResponse.json({error:"Não foi possível carregar as publicações."},{status:503}); }
}
export async function POST(request:NextRequest) {
 const user=await getCurrentUser(); if(!user)return NextResponse.json({error:"Não autenticado."},{status:401});
 try {
  const body=await request.json(), message=String(body.message??"").trim();
  if(!message||message.length>10000)return NextResponse.json({error:"A mensagem deve ter entre 1 e 10.000 caracteres."},{status:400});
  const channel=["WHATSAPP","INSTAGRAM","TIKTOK"].includes(body.channel)?body.channel:"WHATSAPP";
  const mediaUrl=body.mediaUrl?String(body.mediaUrl).trim():null;
  if(mediaUrl){try{const parsed=new URL(mediaUrl);if(!["https:"].includes(parsed.protocol))throw new Error();}catch{return NextResponse.json({error:"Informe uma URL pública válida começando com https://."},{status:400});}}
  if(channel==="INSTAGRAM"&&!mediaUrl)return NextResponse.json({error:"Para preparar uma publicação no Instagram, informe a URL pública da imagem ou vídeo."},{status:400});
  const productId=body.productId?String(body.productId):null, templateId=body.templateId?String(body.templateId):null;
  let scheduledAt:Date|null=null;
  if(body.scheduledAt){scheduledAt=new Date(body.scheduledAt);if(Number.isNaN(scheduledAt.getTime())||scheduledAt.getTime()<=Date.now())return NextResponse.json({error:"Escolha uma data e horário futuros."},{status:400});}
  if(productId&&!await prisma.product.findFirst({where:{id:productId,userId:user.id},select:{id:true}}))return NextResponse.json({error:"Produto não encontrado nesta conta."},{status:400});
  if(templateId&&!await prisma.messageTemplate.findFirst({where:{id:templateId,userId:user.id},select:{id:true}}))return NextResponse.json({error:"Modelo não encontrado nesta conta."},{status:400});
  const item=await prisma.publication.create({data:{userId:user.id,message,mediaUrl,channel,productId,templateId,scheduledAt,status:scheduledAt?"SCHEDULED":"DRAFT"}});
  return NextResponse.json(item,{status:201});
 } catch { return NextResponse.json({error:"Não foi possível criar a publicação."},{status:503}); }
}