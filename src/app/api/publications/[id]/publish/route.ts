import { NextResponse } from "next/server";
import { createDecipheriv, createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
type Context={params:Promise<{id:string}>};
export const dynamic="force-dynamic";
function decrypt(value:string){
 const [iv,tag,data]=value.split(".");
 if(!iv||!tag||!data)throw new Error("TOKEN_INVALID");
 const key=createHash("sha256").update(process.env.AUTH_SECRET!).digest();
 const decipher=createDecipheriv("aes-256-gcm",key,Buffer.from(iv,"base64url"));
 decipher.setAuthTag(Buffer.from(tag,"base64url"));
 return Buffer.concat([decipher.update(Buffer.from(data,"base64url")),decipher.final()]).toString("utf8");
}
export async function POST(_request:Request,context:Context){
 const user=await getCurrentUser();
 if(!user)return NextResponse.json({error:"Não autenticado."},{status:401});
 const {id}=await context.params;
 try{
  const publication=await prisma.publication.findFirst({where:{id,userId:user.id}});
  if(!publication)return NextResponse.json({error:"Publicação não encontrada."},{status:404});
  if(publication.channel!=="INSTAGRAM")return NextResponse.json({error:"Esta ação é exclusiva para publicações do Instagram."},{status:400});
  if(publication.status!=="APPROVED")return NextResponse.json({error:"Aprove a publicação antes de enviá-la."},{status:400});
  if(!publication.mediaUrl)return NextResponse.json({error:"Adicione uma URL pública de imagem antes de publicar."},{status:400});
  const connection=await prisma.instagramConnection.findUnique({where:{userId:user.id}});
  if(!connection?.instagramAccountId)return NextResponse.json({error:"A conta está conectada, mas o ID profissional do Instagram não foi identificado. Reconecte a conta pela página Configurações."},{status:409});
  const token=decrypt(connection.encryptedAccessToken);
  const base="https://graph.facebook.com/v27.0";
  const createUrl=new URL(base+"/"+encodeURIComponent(connection.instagramAccountId)+"/media");
  createUrl.searchParams.set("image_url",publication.mediaUrl);
  createUrl.searchParams.set("caption",publication.message);
  createUrl.searchParams.set("access_token",token);
  const createResponse=await fetch(createUrl,{method:"POST",cache:"no-store"});
  const createData=await createResponse.json();
  if(!createResponse.ok||!createData.id){
   const detail=createData?.error?.message;
   return NextResponse.json({error:detail?("A Meta recusou a mídia: "+detail):"A Meta não conseguiu criar o conteúdo. Verifique se o link da imagem é público e acessível."},{status:502});
  }
  const publishUrl=new URL(base+"/"+encodeURIComponent(connection.instagramAccountId)+"/media_publish");
  publishUrl.searchParams.set("creation_id",String(createData.id));
  publishUrl.searchParams.set("access_token",token);
  const publishResponse=await fetch(publishUrl,{method:"POST",cache:"no-store"});
  const publishData=await publishResponse.json();
  if(!publishResponse.ok||!publishData.id){
   const detail=publishData?.error?.message;
   return NextResponse.json({error:detail?("A Meta não publicou o conteúdo: "+detail):"A Meta não concluiu a publicação."},{status:502});
  }
  const updated=await prisma.publication.update({where:{id:publication.id},data:{status:"SENT",scheduledAt:null}});
  return NextResponse.json({success:true,publication:updated,instagramMediaId:String(publishData.id)});
 }catch{
  return NextResponse.json({error:"Falha ao enviar para o Instagram. Confira a conexão e tente novamente."},{status:500});
 }
}