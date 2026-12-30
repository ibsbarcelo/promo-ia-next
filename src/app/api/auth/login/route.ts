import {NextRequest,NextResponse} from "next/server";
import {compare} from "bcryptjs";
import {prisma} from "@/lib/prisma";
import {createSession} from "@/lib/auth";
export async function POST(request:NextRequest){
 try{
  const body=await request.json();
  const email=String(body.email??"").trim().toLowerCase();
  const password=String(body.password??"");
  if(!email||!password)return NextResponse.json({error:"Informe e-mail e senha."},{status:400});
  const user=await prisma.user.findUnique({where:{email}});
  if(!user||!(await compare(password,user.password)))return NextResponse.json({error:"E-mail ou senha incorretos."},{status:401});
  await createSession(user.id);
  return NextResponse.json({user:{id:user.id,name:user.name,email:user.email}});
 }catch{return NextResponse.json({error:"Não foi possível entrar. Tente novamente."},{status:503});}
}