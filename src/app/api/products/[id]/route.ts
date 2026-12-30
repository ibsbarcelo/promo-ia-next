import {NextRequest,NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";
import {getCurrentUser} from "@/lib/auth";
type Context={params:Promise<{id:string}>};
export async function PATCH(request:NextRequest,context:Context){
 const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Não autenticado."},{status:401});
 const {id}=await context.params;
 try{
  const body=await request.json(),data:Record<string,unknown>={};
  for(const key of ["name","url","category","notes"] as const)if(key in body)data[key]=body[key]===null?null:String(body[key]).trim();
  for(const key of ["currentPrice","oldPrice","commission"] as const)if(key in body){const v=body[key]===""||body[key]===null?null:Number(body[key]);if(v!==null&&(!Number.isFinite(v)||v<0||(key==="commission"&&v>100)))return NextResponse.json({error:"Confira os valores informados."},{status:400});data[key]=v;}
  const result=await prisma.product.updateMany({where:{id,userId:user.id},data});
  if(!result.count)return NextResponse.json({error:"Produto não encontrado."},{status:404});
  return NextResponse.json(await prisma.product.findFirst({where:{id,userId:user.id}}));
 }catch{return NextResponse.json({error:"Não foi possível atualizar o produto."},{status:400});}
}
export async function DELETE(_request:Request,context:Context){
 const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Não autenticado."},{status:401});
 const {id}=await context.params;const result=await prisma.product.deleteMany({where:{id,userId:user.id}});
 return result.count?NextResponse.json({success:true}):NextResponse.json({error:"Produto não encontrado."},{status:404});
}