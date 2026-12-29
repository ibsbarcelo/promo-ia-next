import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
export const dynamic="force-dynamic";

export async function GET(){
 try{return NextResponse.json(await prisma.publication.findMany({orderBy:{createdAt:"desc"}}));}
 catch{return NextResponse.json({error:"Não foi possível carregar as publicações."},{status:503});}
}
export async function POST(request:NextRequest){
 try{
  const body=await request.json();
  const message=String(body.message??"").trim();
  if(!message)return NextResponse.json({error:"Escreva a mensagem da publicação."},{status:400});
  const allowed=["WHATSAPP","INSTAGRAM","TIKTOK"];
  const channel=allowed.includes(body.channel)?body.channel:"WHATSAPP";
  const status=body.status==="APPROVED"?"APPROVED":"DRAFT";
  const publication=await prisma.publication.create({data:{message,channel,status,productId:body.productId||null,templateId:body.templateId||null}});
  return NextResponse.json(publication,{status:201});
 }catch{return NextResponse.json({error:"Não foi possível criar a publicação."},{status:503});}
}