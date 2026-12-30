import {NextRequest,NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";
import {getCurrentUser} from "@/lib/auth";
export const dynamic="force-dynamic";
export async function GET(){const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Não autenticado."},{status:401});try{return NextResponse.json(await prisma.publication.findMany({where:{userId:user.id},orderBy:{createdAt:"desc"}}))}catch{return NextResponse.json({error:"Não foi possível carregar as publicações."},{status:503})}}
export async function POST(request:NextRequest){
 const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Não autenticado."},{status:401});
 try{const body=await request.json(),message=String(body.message??"").trim();if(!message)return NextResponse.json({error:"Escreva a mensagem."},{status:400});const channel=["WHATSAPP","INSTAGRAM","TIKTOK"].includes(body.channel)?body.channel:"WHATSAPP";const productId=body.productId?String(body.productId):null,templateId=body.templateId?String(body.templateId):null;
  if(productId&&!await prisma.product.findFirst({where:{id:productId,userId:user.id},select:{id:true}}))return NextResponse.json({error:"Produto não encontrado nesta conta."},{status:400});
  if(templateId&&!await prisma.messageTemplate.findFirst({where:{id:templateId,userId:user.id},select:{id:true}}))return NextResponse.json({error:"Modelo não encontrado nesta conta."},{status:400});
  const item=await prisma.publication.create({data:{userId:user.id,message,channel,productId,templateId,status:"DRAFT"}});return NextResponse.json(item,{status:201});
 }catch{return NextResponse.json({error:"Não foi possível criar a publicação."},{status:503})}
}