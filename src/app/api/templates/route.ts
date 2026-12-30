import {NextRequest,NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";
import {getCurrentUser} from "@/lib/auth";
export const dynamic="force-dynamic";
export async function GET(){const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Não autenticado."},{status:401});try{return NextResponse.json(await prisma.messageTemplate.findMany({where:{userId:user.id},orderBy:{updatedAt:"desc"}}))}catch{return NextResponse.json({error:"Não foi possível carregar os modelos."},{status:503})}}
export async function POST(request:NextRequest){
 const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Não autenticado."},{status:401});
 try{const body=await request.json(),name=String(body.name??"").trim(),content=String(body.content??"").trim();if(!name||!content)return NextResponse.json({error:"Informe nome e conteúdo."},{status:400});if(name.length>80||content.length>5000)return NextResponse.json({error:"Confira o tamanho dos campos."},{status:400});return NextResponse.json(await prisma.messageTemplate.create({data:{userId:user.id,name,content}}),{status:201})}catch{return NextResponse.json({error:"Não foi possível salvar o modelo."},{status:503})}
}