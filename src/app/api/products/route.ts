import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
export const dynamic = "force-dynamic";
function money(value: unknown) {
 if(value===""||value===null||value===undefined)return null;
 const n=Number(value);return Number.isFinite(n)&&n>=0?n:NaN;
}
export async function GET(){
 const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Não autenticado."},{status:401});
 try{return NextResponse.json(await prisma.product.findMany({where:{userId:user.id},orderBy:{createdAt:"desc"}}));}
 catch{return NextResponse.json({error:"Não foi possível carregar os produtos."},{status:503});}
}
export async function POST(request:NextRequest){
 const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Não autenticado."},{status:401});
 try{
  const body=await request.json(),name=String(body.name??"").trim(),url=String(body.url??"").trim();
  if(!name||!url)return NextResponse.json({error:"Informe o nome e o link do produto."},{status:400});
  let parsed:URL;try{parsed=new URL(url)}catch{return NextResponse.json({error:"Informe um link válido."},{status:400})}
  if(!["http:","https:"].includes(parsed.protocol))return NextResponse.json({error:"O link precisa começar com http ou https."},{status:400});
  const currentPrice=money(body.currentPrice),oldPrice=money(body.oldPrice),commission=money(body.commission);
  if([currentPrice,oldPrice,commission].some(Number.isNaN))return NextResponse.json({error:"Os valores precisam ser números positivos."},{status:400});
  if(commission!==null&&commission>100)return NextResponse.json({error:"A comissão não pode passar de 100%."},{status:400});
  const product=await prisma.product.create({data:{userId:user.id,name,url,category:String(body.category||"Outros"),currentPrice,oldPrice,commission,notes:String(body.notes||"").trim()||null}});
  return NextResponse.json(product,{status:201});
 }catch{return NextResponse.json({error:"Não foi possível salvar o produto."},{status:503});}
}