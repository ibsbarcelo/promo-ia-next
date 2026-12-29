import { NextRequest,NextResponse } from "next/server";
import {prisma} from "@/lib/prisma";
type Context={params:Promise<{id:string}>};
export async function PATCH(request:NextRequest,context:Context){
 const {id}=await context.params;
 try{
  const body=await request.json();
  const allowed=["DRAFT","APPROVED","SCHEDULED","SENT","CANCELLED"];
  if(!allowed.includes(body.status))return NextResponse.json({error:"Status inválido."},{status:400});
  const item=await prisma.publication.update({where:{id},data:{status:body.status}});
  return NextResponse.json(item);
 }catch{return NextResponse.json({error:"Não foi possível atualizar a publicação."},{status:404});}
}
export async function DELETE(_request:Request,context:Context){
 const {id}=await context.params;
 try{await prisma.publication.delete({where:{id}});return NextResponse.json({success:true});}
 catch{return NextResponse.json({error:"Publicação não encontrada."},{status:404});}
}