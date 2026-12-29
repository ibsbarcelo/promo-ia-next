import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
type Context={params:Promise<{id:string}>};
export async function DELETE(_request:Request,context:Context){
 const {id}=await context.params;
 try{await prisma.messageTemplate.delete({where:{id}});return NextResponse.json({success:true});}
 catch{return NextResponse.json({error:"Modelo não encontrado."},{status:404});}
}