"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { ArrowLeft, Instagram, CheckCircle2, AlertCircle, LoaderCircle, MessageCircle } from "lucide-react";

type InstagramStatus = { connected: boolean; connection: { username: string | null; instagramAccountId: string | null; connectedAt: string } | null };
type WhatsAppStatus = { available: boolean; connected: boolean; status: string; message?: string; connection?: { phoneNumber: string | null; displayName: string | null; lastConnectedAt: string | null } | null };

export default function SettingsPage() {
 const [status,setStatus]=useState<InstagramStatus>({connected:false,connection:null});
 const [whatsApp,setWhatsApp]=useState<WhatsAppStatus>({available:false,connected:false,status:"DISCONNECTED"});
 const [loading,setLoading]=useState(true);
 const [notice,setNotice]=useState("");
 const [phone,setPhone]=useState("+55");
 const [pairingCode,setPairingCode]=useState("");
 const [qrImage,setQrImage]=useState("");
 const [waBusy,setWaBusy]=useState(false);

 const refreshWhatsApp=useCallback(async()=>{
  try{
   const response=await fetch("/api/integrations/whatsapp/status",{cache:"no-store"});
   if(response.ok){const data=await response.json();setWhatsApp(data);}
  }catch{}
 },[]);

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

 useEffect(()=>{
  if(whatsApp.connected)return;
  const timer=window.setInterval(refreshWhatsApp,3000);
  return ()=>window.clearInterval(timer);
 },[whatsApp.connected,refreshWhatsApp]);

 useEffect(()=>{
  let cancelled=false;
  const loadQr=async()=>{
   if(whatsApp.status!=="QR_PENDING"){setQrImage("");return;}
   try{
    const response=await fetch("/api/integrations/whatsapp/qr",{cache:"no-store"});
    if(!response.ok)return;
    const data=await response.json();
    if(data.available&&data.qr){
     const image=await QRCode.toDataURL(data.qr,{width:240,margin:1});
     if(!cancelled)setQrImage(image);
    }
   }catch{}
  };
  void loadQr();
  const timer=window.setInterval(loadQr,3000);
  return ()=>{cancelled=true;window.clearInterval(timer);};
 },[whatsApp.status]);

 const requestPairing=async()=>{
  setWaBusy(true);setPairingCode("");setNotice("");
  try{
   const response=await fetch("/api/integrations/whatsapp/pairing",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({phoneNumber:phone.trim()})});
   const data=await response.json();
   if(!response.ok)throw new Error(data.error||"Não foi possível solicitar o código.");
   setNotice("Solicitação registrada. Aguarde o worker gerar o código.");
   const started=Date.now();
   const poll=window.setInterval(async()=>{
    try{
     const result=await fetch("/api/integrations/whatsapp/pairing",{cache:"no-store"});
     const payload=await result.json();
     if(payload.ready&&payload.code){setPairingCode(payload.code);window.clearInterval(poll);setWaBusy(false);}
     else if(result.status===409){setNotice(payload.error||"Falha ao gerar o código.");window.clearInterval(poll);setWaBusy(false);}
     else if(Date.now()-started>60000){setNotice("O código ainda não chegou. Verifique se o serviço de conexão está ativo.");window.clearInterval(poll);setWaBusy(false);}
    }catch{}
   },2000);
  }catch(error){setNotice(error instanceof Error?error.message:"Erro ao solicitar código.");setWaBusy(false);}
 };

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
    {loading?<p><LoaderCircle/> Verificando conexão...</p>:whatsApp.connected?<p><CheckCircle2 color="green"/> WhatsApp conectado {whatsApp.connection?.phoneNumber ? "("+whatsApp.connection.phoneNumber+")" : ""}</p>:<p><AlertCircle/> Status: {whatsApp.status}</p>}
    <p>Quando o serviço de conexão estiver ativo, você poderá vincular o WhatsApp por QR Code ou pelo número de telefone.</p>
    {qrImage&&<div style={{margin:"16px 0",textAlign:"center"}}><img src={qrImage} alt="QR Code para conectar o WhatsApp" width="240" height="240"/><p>Abra o WhatsApp no celular e acesse Dispositivos conectados para ler o código.</p></div>}
    <label htmlFor="wa-phone">Telefone com código do país</label>
    <input id="wa-phone" type="tel" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+5511999999999" />
    <button className="primary-button" type="button" onClick={requestPairing} disabled={waBusy||whatsApp.connected}>{waBusy?"Aguardando código...":"Gerar código de vinculação"}</button>
    {pairingCode&&<p role="status" style={{fontSize:24,fontWeight:700,letterSpacing:3,marginTop:16}}>{pairingCode}</p>}
    {notice&&<p role="status">{notice}</p>}
    <p style={{fontSize:13,marginTop:12}}>A conexão depende do worker estar ativo no servidor. O envio manual pelo WhatsApp continua disponível.</p>
   </section>
  </section>
 </main>;
}
