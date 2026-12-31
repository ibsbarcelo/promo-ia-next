"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Instagram, CheckCircle2, AlertCircle, LoaderCircle, MessageCircle } from "lucide-react";

type InstagramStatus = { connected: boolean; connection: { username: string | null; instagramAccountId: string | null; connectedAt: string } | null };
type WhatsAppStatus = { available: boolean; connected: boolean; status: string; message?: string; connection?: { phoneNumber: string | null; displayName: string | null; lastConnectedAt: string | null } | null };

export default function SettingsPage() {
 const [status,setStatus]=useState<InstagramStatus>({connected:false,connection:null});
 const [whatsApp,setWhatsApp]=useState<WhatsAppStatus>({available:false,connected:false,status:"DISCONNECTED"});
 const [loading,setLoading]=useState(true);
 const [notice,setNotice]=useState("");

 useEffect(()=>{
  const p=new URLSearchParams(window.location.search);
  const result=p.get("instagram");
  if(result==="connected")setNotice("Instagram conectado com sucesso.");
  else if(result)setNotice("Não foi possível concluir a conexão. Confira a configuração da Meta e tente novamente.");
  Promise.all([
   fetch("/api/integrations/instagram/status",{cache:"no-store"}).then(r=>r.json()),
   fetch("/api/integrations/whatsapp/status",{cache:"no-store"}).then(r=>r.json())
  ]).then(([instagram,wa])=>{setStatus(instagram);setWhatsApp(wa);}).finally(()=>setLoading(false));
 },[]);

 return <main className="products-page">
  <header className="products-top"><Link href="/" className="back-link"><ArrowLeft size={17}/> Voltar ao painel</Link><span className="products-brand">Promo IA</span></header>
  <section className="products-content">
   <div className="products-eyebrow">CANAIS E INTEGRAÇÕES</div><h1>Configurações</h1><p>Conecte seus canais para preparar suas publicações.</p>
   <section className="product-form" style={{marginTop:24}}>
    <h2><Instagram size={22}/> Instagram</h2>
    {notice&&<p role="status">{notice}</p>}
    {loading?<p><LoaderCircle/> Verificando conexão...</p>:status.connected?<p><CheckCircle2 color="green"/> Conta conectada {status.connection?.username ? "@" + status.connection.username : ""}</p>:<p><AlertCircle/> Nenhuma conta conectada.</p>}
    <p>A conexão autoriza o Promo IA a acessar os recursos permitidos na configuração da Meta. Publicações automáticas ainda dependem da implementação e aprovação das permissões necessárias.</p>
    <a className="primary-button" href="/api/integrations/instagram/connect">Conectar Instagram</a>
   </section>
   <section className="product-form" style={{marginTop:20}}>
    <h2><MessageCircle size={22}/> WhatsApp</h2>
    {loading?<p><LoaderCircle/> Verificando conexão...</p>:whatsApp.connected?<p><CheckCircle2 color="green"/> WhatsApp conectado {whatsApp.connection?.phoneNumber ? "("+whatsApp.connection.phoneNumber+")" : ""}</p>:<p><AlertCircle/> Conexão ainda não disponível.</p>}
    <p>Estamos preparando a conexão por QR Code e código de vinculação. O serviço de conexão ainda não foi iniciado, portanto nenhum QR Code será exibido como se estivesse funcionando.</p>
    <button className="primary-button" type="button" disabled title="Disponível após a implantação do serviço de conexão">Conexão em preparação</button>
   </section>
  </section>
 </main>;
}
