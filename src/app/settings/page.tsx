"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Instagram, CheckCircle2, AlertCircle, LoaderCircle } from "lucide-react";
type Status = { connected: boolean; connection: { username: string | null; instagramAccountId: string | null; connectedAt: string } | null };
export default function SettingsPage() {
 const [status,setStatus]=useState<Status>({connected:false,connection:null});
 const [loading,setLoading]=useState(true);
 const [notice,setNotice]=useState("");
 useEffect(()=>{const p=new URLSearchParams(window.location.search);const result=p.get("instagram");if(result==="connected")setNotice("Instagram conectado com sucesso.");else if(result)setNotice("Não foi possível concluir a conexão. Confira a configuração da Meta e tente novamente.");fetch("/api/integrations/instagram/status",{cache:"no-store"}).then(r=>r.json()).then(setStatus).finally(()=>setLoading(false));},[]);
 return <main className="products-page"><header className="products-top"><Link href="/" className="back-link"><ArrowLeft size={17}/> Voltar ao painel</Link><span className="products-brand">Promo IA</span></header><section className="products-content"><div className="products-eyebrow">CANAIS E INTEGRAÇÕES</div><h1>Configurações</h1><p>Conecte seus canais para preparar suas publicações.</p><section className="product-form" style={{marginTop:24}}><h2><Instagram size={22}/> Instagram</h2>{notice&&<p role="status">{notice}</p>}{loading?<p><LoaderCircle/> Verificando conexão...</p>:status.connected?<p><CheckCircle2 color="green"/> Conta conectada {status.connection?.username ? "@" + status.connection.username : ""}</p>:<p><AlertCircle/> Nenhuma conta conectada.</p>}<p>A conexão autoriza o Promo IA a acessar os recursos permitidos na configuração da Meta. Publicações automáticas ainda dependem da implementação e aprovação das permissões necessárias.</p><a className="primary-button" href="/api/integrations/instagram/connect">Conectar Instagram</a></section></section></main>;
}