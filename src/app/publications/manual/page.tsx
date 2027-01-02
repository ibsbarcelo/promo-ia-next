"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Send, CheckCircle2, LoaderCircle, MessageCircle, Users, ExternalLink, Copy, Image as ImageIcon, RefreshCw } from "lucide-react";

type Publication = { id: string; message: string; mediaUrl: string | null; channel: string; status: string; createdAt: string; updatedAt?: string; scheduledAt?: string | null };
type Group = { id: string; name: string; active: boolean };

export default function ManualSendPage() {
  const [items, setItems] = useState<Publication[]>([]);
  const [sentItems, setSentItems] = useState<Publication[]>([]);
  const [scheduledItems, setScheduledItems] = useState<Publication[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedGroup, setSelectedGroup] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showHistory, setShowHistory] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function load() {
    setLoading(true); setError("");
    try {
      const [pubResponse, groupResponse] = await Promise.all([fetch("/api/publications"), fetch("/api/groups")]);
      const [pubData, groupData] = await Promise.all([pubResponse.json(), groupResponse.json()]);
      if (!pubResponse.ok) throw new Error(pubData.error || "Não foi possível carregar a fila.");
      if (!groupResponse.ok) throw new Error(groupData.error || "Não foi possível carregar os grupos.");
      const whatsappItems = Array.isArray(pubData) ? pubData.filter((item: Publication) => item.channel === "WHATSAPP") : [];
      setItems(whatsappItems.filter((item: Publication) => ["DRAFT", "APPROVED"].includes(item.status) || (item.status === "SCHEDULED" && !!item.scheduledAt && new Date(item.scheduledAt).getTime() <= Date.now())).sort((a: Publication, b: Publication) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      setScheduledItems(whatsappItems.filter((item: Publication) => item.status === "SCHEDULED" && !!item.scheduledAt && new Date(item.scheduledAt).getTime() > Date.now()).sort((a: Publication, b: Publication) => new Date(a.scheduledAt!).getTime() - new Date(b.scheduledAt!).getTime()));
      setSentItems(whatsappItems.filter((item: Publication) => item.status === "SENT").sort((a: Publication, b: Publication) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime()));
      const activeGroups = Array.isArray(groupData) ? groupData.filter((group: Group) => group.active) : [];
      setGroups(activeGroups);
      setSelectedGroup(current => activeGroups.some((item: Group) => item.id === current) ? current : activeGroups[0]?.id || "");
    } catch (e) { setError(e instanceof Error ? e.message : "Falha ao carregar."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  const group = useMemo(() => groups.find(item => item.id === selectedGroup), [groups, selectedGroup]);
  const visibleItems = useMemo(() => items.filter(item => (statusFilter === "ALL" || item.status === statusFilter) && item.message.toLocaleLowerCase().includes(searchTerm.trim().toLocaleLowerCase())), [items, searchTerm, statusFilter]);
  function dateLabel(value: string) { return new Date(value).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }); }

  async function copyMessage(message: string) {
    try {
      await navigator.clipboard.writeText(message);
      setNotice("Mensagem copiada. Agora você pode colar no WhatsApp.");
      setError("");
    } catch {
      setError("Não foi possível copiar automaticamente. Abra a oferta e copie o texto manualmente.");
    }
  }

  function openWhatsApp(item: Publication) {
    if (!group) { setError("Cadastre ou selecione um grupo ativo antes de continuar."); return; }
    const message = item.message;
    const url = "https://wa.me/?text=" + encodeURIComponent(message);
    window.open(url, "_blank", "noopener,noreferrer");
    setNotice("WhatsApp aberto. Escolha o grupo indicado abaixo e toque em Enviar no próprio WhatsApp.");
    setError("");
  }

  async function markSent(id: string) {
    if (!confirm("Você já enviou esta oferta no grupo pelo WhatsApp?")) return;
    setBusy(id); setError(""); setNotice("");
    try {
      const response = await fetch("/api/publications/" + id + "/manual-send", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível atualizar a publicação.");
      setItems(current => current.filter(item => item.id !== id));
      setSentItems(current => [data.publication, ...current]);
      setNotice("Oferta marcada como enviada.");
    } catch (e) { setError(e instanceof Error ? e.message : "Falha ao atualizar."); }
    finally { setBusy(""); }
  }

  return <main className="products-page">
    <header className="products-top"><Link href="/publications" className="back-link"><ArrowLeft size={17}/> Voltar às publicações</Link><span className="products-brand">Promo IA</span></header>
    <section className="products-content">
      <div className="products-title-row"><div><div className="products-eyebrow">WHATSAPP</div><h1>Central de envios manuais</h1><p>Organize suas ofertas e envie pessoalmente para cada grupo.</p></div><button className="secondary-button" type="button" disabled={loading} onClick={() => void load()}><RefreshCw size={16}/> Atualizar fila</button></div>
      <section className="panel template-form">
        <div className="panel-heading"><div><h3>Grupo de destino</h3><p>Use como referência para conferir o grupo no WhatsApp antes de enviar.</p></div><Users size={19}/></div>
        {groups.length ? <select value={selectedGroup} onChange={event => setSelectedGroup(event.target.value)}><option value="">Selecione um grupo</option>{groups.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select> : <p className="auth-hint">Nenhum grupo ativo cadastrado. Cadastre seus grupos em Meus grupos.</p>}
        {group && <p className="auth-hint">Grupo de referência: <strong>{group.name}</strong>. O WhatsApp não seleciona o grupo automaticamente; confira e escolha esse grupo antes de enviar.</p>}
        <p className="auth-hint">Por segurança, o WhatsApp abre com a mensagem preenchida, mas você escolhe o grupo no aplicativo e confirma o envio. O Promo IA não envia nada sozinho.</p>
      </section>
      {notice && <div className="products-success"><CheckCircle2 size={18}/> {notice}</div>}
      {error && <div className="products-error">{error}</div>}
      <div className="panel-heading" style={{marginTop:24}}><div><h3>Ofertas prontas para enviar</h3><p>{visibleItems.length} exibida(s) de {items.length} oferta(s) aguardando divulgação</p></div><MessageCircle size={19}/></div>
      <input aria-label="Buscar oferta" type="search" value={searchTerm} onChange={event => setSearchTerm(event.target.value)} placeholder="Buscar oferta pelo nome ou mensagem..." style={{width:"100%",marginBottom:10}} />
      <select aria-label="Filtrar ofertas por situação" value={statusFilter} onChange={event => setStatusFilter(event.target.value)} style={{width:"100%",marginBottom:14}}><option value="ALL">Todas as ofertas</option><option value="DRAFT">Somente rascunhos</option><option value="APPROVED">Somente aprovadas</option><option value="SCHEDULED">Somente agendadas prontas</option></select>
      {loading ? <div className="products-empty"><LoaderCircle className="spin" size={20}/> Carregando fila...</div> : items.length === 0 ? <div className="products-empty"><div className="products-empty-icon"><CheckCircle2 size={24}/></div><strong>Nenhuma oferta aguardando</strong><p>Prepare uma publicação com o canal WhatsApp para ela aparecer aqui.</p><Link className="primary-button" href="/publications">Preparar publicação</Link></div> : visibleItems.length === 0 ? <div className="products-empty"><strong>Nenhuma oferta encontrada</strong><p>Tente buscar por outro nome ou trecho da mensagem.</p></div> : visibleItems.map(item => <article className="template-card" key={item.id}>
        <div className="template-card-top"><strong>Oferta · {item.status === "APPROVED" ? "Aprovada" : item.status === "SCHEDULED" ? "Agendada" : "Rascunho"}</strong><span className="category-chip">{item.status === "SCHEDULED" && item.scheduledAt ? "Programada para " + dateLabel(item.scheduledAt) : "Criada em " + dateLabel(item.createdAt)}</span></div>
        <p style={{whiteSpace:"pre-wrap"}}>{item.message}</p>
        {item.mediaUrl && <p><a href={item.mediaUrl} target="_blank" rel="noreferrer">Abrir imagem da oferta <ExternalLink size={13}/></a></p>}
        <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:14}}>
          <button className="primary-button" type="button" disabled={!group || !!busy} onClick={() => openWhatsApp(item)}><Send size={16}/> Abrir WhatsApp</button>
          <button className="secondary-button" type="button" disabled={!!busy} onClick={() => void copyMessage(item.message)}><Copy size={16}/> Copiar mensagem</button>
          {item.mediaUrl && <button className="secondary-button" type="button" disabled={!!busy} onClick={() => window.open(item.mediaUrl!, "_blank", "noopener,noreferrer")}><ImageIcon size={16}/> Abrir imagem</button>}
          <button className="secondary-button" type="button" disabled={!!busy} onClick={() => void markSent(item.id)}>{busy === item.id ? <LoaderCircle className="spin" size={16}/> : <CheckCircle2 size={16}/>} Marcar como enviada</button>
        </div>
      </article>)}
      <div className="panel-heading" style={{marginTop:28}}><div><h3>Próximas ofertas programadas</h3><p>{scheduledItems.length} oferta(s) aguardando o horário programado</p></div></div>
      {loading ? null : scheduledItems.length === 0 ? <div className="products-empty"><strong>Nenhuma oferta futura programada</strong><p>As publicações agendadas aparecerão aqui até chegar o horário de envio manual.</p></div> : scheduledItems.filter(item => item.message.toLocaleLowerCase().includes(searchTerm.trim().toLocaleLowerCase())).map(item => <article className="template-card" key={item.id}><div className="template-card-top"><strong>Oferta programada</strong><span className="category-chip">Programada para {dateLabel(item.scheduledAt!)}</span></div><p style={{whiteSpace:"pre-wrap"}}>{item.message}</p>{item.mediaUrl && <p><a href={item.mediaUrl} target="_blank" rel="noreferrer">Abrir imagem da oferta <ExternalLink size={13}/></a></p>}<p className="auth-hint">Quando chegar o horário, ela passará para a fila de ofertas prontas. O envio continuará sendo manual.</p></article>)}
      <div className="panel-heading" style={{marginTop:28,display:"flex",alignItems:"center",justifyContent:"space-between"}}><div><h3>Histórico de enviadas</h3><p>{sentItems.length} oferta(s) marcada(s) como enviada(s)</p></div><button className="secondary-button" type="button" onClick={() => setShowHistory(value => !value)}>{showHistory ? "Ocultar histórico" : "Ver histórico"}</button></div>
      {showHistory && !loading && (sentItems.length === 0 ? <div className="products-empty"><strong>Nenhuma oferta no histórico ainda</strong><p>Quando você marcar uma oferta como enviada, ela aparecerá aqui.</p></div> : sentItems.map(item => <article className="template-card" key={item.id}><div className="template-card-top"><strong>Oferta enviada</strong><span className="category-chip">Enviada em {dateLabel(item.updatedAt || item.createdAt)}</span></div><p style={{whiteSpace:"pre-wrap"}}>{item.message}</p>{item.mediaUrl && <p><a href={item.mediaUrl} target="_blank" rel="noreferrer">Abrir imagem da oferta <ExternalLink size={13}/></a></p>}</article>))}
    </section>
  </main>;
}
