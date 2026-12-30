import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
type Context={params:Promise<{id:string}>};
export async function PATCH(request:NextRequest,context:Context) {
 const user=await getCurrentUser(); if(!user)return NextResponse.json({error:"Não autenticado."},{status:401});
 const {id}=await context.params;
 try {
  const body=await request.json(),status=String(body.status??"");
  if(!["DRAFT","APPROVED","SCHEDULED","CANCELLED"].includes(status))return NextResponse.json({error:"Status inválido. O status Enviada só poderá ser definido pela integração de envio."},{status:400});
  let scheduledAt:Date|null|undefined;
  if(status==="SCHEDULED"){scheduledAt=new Date(body.scheduledAt);if(!body.scheduledAt||Number.isNaN(scheduledAt.getTime())||scheduledAt.getTime()<=Date.now())return NextResponse.json({error:"Informe uma data e horário futuros para agendar."},{status:400});}
  else if(status==="CANCELLED"||status==="DRAFT")scheduledAt=null;
  const result=await prisma.publication.updateMany({where:{id,userId:user.id},data:{status:status as "DRAFT"|"APPROVED"|"SCHEDULED"|"CANCELLED",...(scheduledAt!==undefined?{scheduledAt}:{})}});
  if(!result.count)return NextResponse.json({error:"Publicação não encontrada."},{status:404});
  return NextResponse.json(await prisma.publication.findFirst({where:{id,userId:user.id}}));
 } catch { return NextResponse.json({error:"Não foi possível atualizar a publicação."},{status:503}); }
}
export async function DELETE(_request:Request,context:Context) {
 const user=await getCurrentUser(); if(!user)return NextResponse.json({error:"Não autenticado."},{status:401});
 const {id}=await context.params; const result=await prisma.publication.deleteMany({where:{id,userId:user.id}});
 return result.count?NextResponse.json({success:true}):NextResponse.json({error:"Publicação não encontrada."},{status:404});
}