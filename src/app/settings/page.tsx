"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { ArrowLeft, Instagram, CheckCircle2, AlertCircle, LoaderCircle, MessageCircle, RefreshCw } from "lucide-react";

type InstagramStatus = { connected: boolean; connection: { username: string | null; instagramAccountId: string | null; connectedAt: string } | null };
type WhatsAppStatus = { available: boolean; connected: boolean; status: string; message?: string; connection?: { phoneNumber: string | null; displayName: string | null; lastConnectedAt: string | null } | null };
type GroupSyncStatus = { requestedAt: string | null; completedAt: string | null; error: string | null; pending: boolean };

export default function SettingsPage() {
 const [status,setStatus]=useState<InstagramStatus>({connected:false,connection:null});
 const [whatsApp,setWhatsApp]=useState<WhatsAppStatus>({available:false,connected:false,status:"DISCONNECTED"});
 const [loading,setLoading]=useState(true);
 const [notice,setNotice]=useState("");
 const [phone,setPhone]=useState("+55");
 const [pairingCode,setPairingCode]=useState("");
 const [qrImage,setQrImage]=useState("");
 const [waBusy,setWaBusy]=useState(false);
 const [syncBusy,setSyncBusy]=useState(false);
 const [syncStatus,setSyncStatus]=useState<GroupSyncStatus>({requestedAt:null,completedAt:null,error:null,pending:false});

 const refreshWhatsApp=useCallback(async()=>{
  try{const response=await fetch("/api/integrations/whatsapp/status",{cache:"no-store"});const data=await response.json();if(response.ok)setWhatsApp(data);else setNotice(data.error||"Não foi possível consultar o WhatsApp.");}catch{setNotice("Falha de comunicação ao consultar o WhatsApp.");}
 },[]);

 useEffect(()=>{
  const p=new URLSearchParams(window.location.search),result=p.get("instagram");
  if(result==="connected")setNotice("Instagram conectado com sucesso.");
  else if(result)setNotice("Não foi possível concluir a conexão. Confira a configuração da Meta e tente novamente.");
  Promise.all([
   fetch("/api/integrations/instagram/status",{cache:"no-store"}).then(r=>r.json()),
   fetch("/api/integrations/whatsapp/status",{cache:"no-store"}).then(r=>r.json())
  ]).then(([instagram,wa])=>{setStatus(instagram);setWhatsApp(wa);}).finally(()=>setLoading(false));
 },[]);

 useEffect(()=>{if(whatsApp.connected)return;const timer=window.setInterval(refreshWhatsApp,3000);return ()=>window.clearInterval(timer);},[whatsApp.connected,refreshWhatsApp]);

 useEffect(()=>{
  let cancelled=false;
  const loadQr=async()=>{
   if(whatsApp.status!=="QR_PENDING"){setQrImage("");return;}
   try{const response=await fetch("/api/integrations/whatsapp/qr",{cache:"no-store"});if(!response.ok)return;const data=await response.json();
    if(data.available&&data.qr){const image=await QRCode.toDataURL(data.qr,{width:240,margin:1});if(!cancelled)setQrImage(image);}
   }catch{}
  };
  void loadQr();const timer=window.setInterval(loadQr,3000);return ()=>{cancelled=true;window.clearInterval(timer);};
 },[whatsApp.status]);

 const requestQr=async()=>{
  setWaBusy(true);setPairingCode("");setNotice("");
  try{
   const response=await fetch("/api/integrations/whatsapp/connect",{method:"POST"});const data=await response.json();
   if(!response.ok)throw new Error(data.error||"Não foi possível iniciar a conexão.");
   setNotice("Conexão iniciada. Aguardando o QR Code...");const started=Date.now();
   const poll=window.setInterval(async()=>{
    try{const result=await fetch("/api/integrations/whatsapp/status",{cache:"no-store"});const payload=await result.json();
     if(result.ok){setWhatsApp(payload);if(payload.status==="QR_PENDING"){setNotice("QR Code pronto. Leia o código com o segundo número.");window.clearInterval(poll);setWaBusy(false);}
      else if(payload.connected){setNotice("WhatsApp conectado.");window.clearInterval(poll);setWaBusy(false);}
      else if(payload.status==="ERROR"||payload.status==="DISCONNECTED"){setNotice(payload.message||"O serviço não conseguiu gerar o QR Code.");window.clearInterval(poll);setWaBusy(false);}
     }else{setNotice(payload.error||"Falha ao consultar o estado da conexão.");window.clearInterval(poll);setWaBusy(false);}
     if(Date.now()-started>45000){setNotice("O QR Code não foi gerado em 45 segundos. Confira a mensagem de status e tente novamente.");window.clearInterval(poll);setWaBusy(false);}
    }catch{if(Date.now()-started>45000){setNotice("O serviço não respondeu ao pedido de conexão. Tente novamente.");window.clearInterval(poll);setWaBusy(false);}}
   },2000);
  }
  catch(error){setNotice(error instanceof Error?error.message:"Erro ao iniciar conexão.");setWaBusy(false);}
 };

 const requestPairing=async()=>{
  setWaBusy(true);setPairingCode("");setNotice("");
  try{
   const response=await fetch("/api/integrations/whatsapp/pairing",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({phoneNumber:phone.trim()})});
   const data=await response.json();if(!response.ok)throw new Error(data.error||"Não foi possível solicitar o código.");
   setNotice("Solicitação registrada. Aguarde o código ser gerado.");const started=Date.now();
   const poll=window.setInterval(async()=>{
    try{const result=await fetch("/api/integrations/whatsapp/pairing",{cache:"no-store"});const payload=await result.json();
     if(payload.ready&&payload.code){setPairingCode(payload.code);window.clearInterval(poll);setWaBusy(false);}
     else if(result.status===409){setNotice(payload.error||"Falha ao gerar o código.");window.clearInterval(poll);setWaBusy(false);}
     else if(Date.now()-started>60000){setNotice("O código ainda não chegou. Verifique se o Promo IA está aberto e tente novamente.");window.clearInterval(poll);setWaBusy(false);}
    }catch{}
   },2000);
  }catch(error){setNotice(error instanceof Error?error.message:"Erro ao solicitar código.");setWaBusy(false);}
 };

 const syncGroups=async()=>{
  setSyncBusy(true);setNotice("");
  try{
   const response=await fetch("/api/integrations/whatsapp/groups/sync",{method:"POST"});const data=await response.json();
   if(!response.ok)throw new Error(data.error||"Não foi possível solicitar a sincronização.");
   setNotice("Pedido enviado. Aguarde a sincronização terminar e atualize Meus grupos.");const started=Date.now();
   const poll=window.setInterval(async()=>{
    try{const result=await fetch("/api/integrations/whatsapp/groups/sync",{cache:"no-store"});const payload=await result.json();setSyncStatus(payload);
     if(payload.error){setNotice(payload.error);window.clearInterval(poll);setSyncBusy(false);}
     else if(payload.completedAt&&payload.requestedAt&&new Date(payload.completedAt)>=new Date(payload.requestedAt)){setNotice("Grupos sincronizados. Abra Meus grupos para conferir.");window.clearInterval(poll);setSyncBusy(false);}
     else if(Date.now()-started>90000){setNotice("A sincronização ainda não foi concluída. Confira se o worker está ativo.");window.clearInterval(poll);setSyncBusy(false);}
    }catch{}
   },3000);
  }catch(error){setNotice(error instanceof Error?error.message:"Erro ao sincronizar grupos.");setSyncBusy(false);}
 };

 return <main className="products-page">
  <header className="products-top"><Link href="/" className="back-link"><ArrowLeft size={17}/> Voltar ao painel</Link><span className="products-brand">Promo IA</span></header>
  <section className="products-content">
   <div className="products-eyebrow">CANAIS E INTEGRAÇÕES</div><h1>Configurações</h1><p>Conecte seus canais para preparar suas publicações.</p>
   <section className="product-form" style={{marginTop:24}}>
    <h2><Instagram size={22}/> Instagram</h2>
    {notice&&<p role="status">{notice}</p>}
    {loading?<p><LoaderCircle/> Verificando conexão...</p>:status.connected?<p><CheckCircle2 color="green"/> Conta conectada {status.connection?.username ? "@"+status.connection.username : ""}</p>:<p><AlertCircle/> Nenhuma conta conectada.</p>}
    <p>A conexão do WhatsApp é executada pelo próprio serviço Promo IA. Use o segundo número reservado para testes.</p>
    <a className="primary-button" href="/api/integrations/instagram/connect">Conectar Instagram</a>
   </section>
   <section className="product-form" style={{marginTop:20}}>
    <h2><MessageCircle size={22}/> WhatsApp</h2>
    {loading?<p><LoaderCircle/> Verificando conexão...</p>:whatsApp.connected?<p><CheckCircle2 color="green"/> WhatsApp conectado {whatsApp.connection?.phoneNumber ? "("+whatsApp.connection.phoneNumber+")" : ""}</p>:<p><AlertCircle/> Status: {whatsApp.status}{whatsApp.message ? " — "+whatsApp.message : ""}</p>}
    <p>Escolha uma das opções abaixo. Use somente o segundo número reservado para os testes.</p>
    <div style={{border:"1px solid #eadde5",borderRadius:12,padding:16,marginTop:14}}>
     <h3>Opção 1 — Conectar por QR Code</h3>
     <p>Não precisa informar telefone. Clique para solicitar o QR Code e leia com o WhatsApp do segundo celular.</p>
     <button className="secondary-button" type="button" onClick={requestQr} disabled={waBusy||whatsApp.connected}>{waBusy?"Aguardando resposta do serviço...":"Gerar QR Code"}</button>
     {qrImage&&<div style={{margin:"16px 0",textAlign:"center"}}><img src={qrImage} alt="QR Code para conectar o WhatsApp" width="240" height="240"/><p>WhatsApp → Dispositivos conectados → Conectar dispositivo.</p></div>}
    </div>
    <div style={{border:"1px solid #eadde5",borderRadius:12,padding:16,marginTop:14}}>
     <h3>Opção 2 — Conectar com número de telefone</h3>
     <p>Digite o número do WhatsApp que será conectado, incluindo o código do país.</p>
     <label htmlFor="wa-phone">Número de telefone</label>
     <input id="wa-phone" type="tel" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+5511999999999"/>
     <button className="primary-button" type="button" onClick={requestPairing} disabled={waBusy||whatsApp.connected||phone.replace(/\\D/g,"").length<10}>{waBusy?"Solicitando código...":"Gerar código de vinculação"}</button>
     </div>
    {pairingCode&&<p role="status" style={{fontSize:24,fontWeight:700,letterSpacing:3,marginTop:16}}>{pairingCode}</p>}
    <button className="secondary-button" type="button" onClick={syncGroups} disabled={!whatsApp.connected||syncBusy} style={{marginTop:12}}>{syncBusy?<LoaderCircle className="spin" size={16}/>:<RefreshCw size={16}/>} Sincronizar meus grupos</button>
    {syncStatus.completedAt&&<p style={{fontSize:13}}>Última sincronização: {new Date(syncStatus.completedAt).toLocaleString("pt-BR")}</p>}
    {notice&&<p role="status">{notice}</p>}
    <p style={{fontSize:13,marginTop:12}}>A sincronização importa os grupos dos quais este número participa. Ela não envia mensagens. O envio automático permanece bloqueado enquanto concluímos os testes.</p>
   </section>
  </section>
 </main>;
}
