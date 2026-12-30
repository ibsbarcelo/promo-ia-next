import {NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";
import {getCurrentUser} from "@/lib/auth";
type Context={params:Promise<{id:string}>};
export async function DELETE(_request:Request,context:Context){const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Não autenticado."},{status:401});const {id}=await context.params;const r=await prisma.messageTemplate.deleteMany({where:{id,userId:user.id}});return r.count?NextResponse.json({success:true}):NextResponse.json({error:"Modelo não encontrado."},{status:404})}
