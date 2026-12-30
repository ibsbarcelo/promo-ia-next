import {NextRequest,NextResponse} from "next/server";
import {hash} from "bcryptjs";
import {prisma} from "@/lib/prisma";
import {createSession} from "@/lib/auth";
export async function POST(request:NextRequest){
 try{
  const body=await request.json();
  const name=String(body.name??"").trim();
  const email=String(body.email??"").trim().toLowerCase();
  const password=String(body.password??"");
  if(name.length<2||name.length>80)return NextResponse.json({error:"Informe seu nome (de 2 a 80 caracteres)."},{status:400});
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>190)return NextResponse.json({error:"Informe um e-mail válido."},{status:400});
  if(password.length<10||password.length>128)return NextResponse.json({error:"A senha precisa ter entre 10 e 128 caracteres."},{status:400});
  const existing=await prisma.user.findUnique({where:{email},select:{id:true}});
  if(existing)return NextResponse.json({error:"Este e-mail já está cadastrado."},{status:409});
  const user=await prisma.user.create({data:{name,email,password:await hash(password,12)},select:{id:true,name:true,email:true}});
  await createSession(user.id);
  return NextResponse.json({user},{status:201});
 }catch{return NextResponse.json({error:"Não foi possível criar a conta. Verifique a configuração do servidor."},{status:503});}
}