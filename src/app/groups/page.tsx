"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Users, Plus, Trash2, LoaderCircle, ExternalLink, PauseCircle, PlayCircle } from "lucide-react";

type Group = { id: string; name: string; inviteUrl: string | null; notes: string | null; active: boolean };

export default function GroupsPage() {
  const [items, setItems] = useState<Group[]>([]);
  const [name, setName] = useState("");
  const [inviteUrl, setInviteUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingGroupId, setUpdatingGroupId] = useState("");
  const [deletingGroupId, setDeletingGroupId] = useState("");
  const [error, setError] = useState("");

  async function load() {
    try {
      const response = await fetch("/api/groups");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setItems(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao carregar grupos.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { void load(); }, []);

  const visibleItems = useMemo(() => items.filter(group => {
    const matchesSearch = (group.name + " " + (group.notes || "")).toLocaleLowerCase().includes(searchTerm.trim().toLocaleLowerCase());
    const matchesStatus = statusFilter === "ALL" || (statusFilter === "ACTIVE" ? group.active : !group.active);
    return matchesSearch && matchesStatus;
  }), [items, searchTerm, statusFilter]);
  const activeCount = items.filter(group => group.active).length;
  const pausedCount = items.length - activeCount;

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, inviteUrl, notes })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setItems(current => [data, ...current]);
      setName("");
      setInviteUrl("");
      setNotes("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao salvar grupo.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(group: Group) {
    if (updatingGroupId || deletingGroupId) return;
    setUpdatingGroupId(group.id);
    setError("");
    try {
      const response = await fetch("/api/groups/" + group.id, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ active: !group.active }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível atualizar o grupo.");
      setItems(current => current.map(item => item.id === group.id ? data : item));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao atualizar grupo.");
    } finally {
      setUpdatingGroupId("");
    }
  }

  async function remove(id: string) {
    if (updatingGroupId || deletingGroupId) return;
    if (!confirm("Excluir este grupo da sua lista?")) return;
    setDeletingGroupId(id);
    setError("");
    try {
      const response = await fetch("/api/groups/" + id, { method: "DELETE" });
      if (!response.ok) throw new Error("Não foi possível excluir o grupo.");
      setItems(current => current.filter(item => item.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao excluir grupo.");
    } finally {
      setDeletingGroupId("");
    }
  }

  return (
    <main className="products-page">
      <header className="products-top">
        <Link href="/" className="back-link"><ArrowLeft size={17}/> Voltar ao painel</Link>
        <span className="products-brand">Promo IA</span>
      </header>
      <section className="products-content">
        <div className="products-title-row">
          <div><div className="products-eyebrow">DESTINOS DE DIVULGAÇÃO</div><h1>Meus grupos</h1><p>Organize os grupos de WhatsApp que você usa para divulgar ofertas.</p></div>
        </div>
        {error && <div className="products-error">{error}</div>}
        <div className="templates-layout">
          <form className="panel template-form" onSubmit={save}>
            <div className="panel-heading"><div><h3>Adicionar grupo</h3><p>Cadastre o nome e, se quiser, o link de convite.</p></div><Users size={18}/></div>
            <label>Nome do grupo *</label>
            <input required minLength={2} maxLength={100} value={name} onChange={event => setName(event.target.value)} placeholder="Ex.: VIP Fitness"/>
            <label>Link de convite do WhatsApp</label>
            <input type="url" value={inviteUrl} onChange={event => setInviteUrl(event.target.value)} placeholder="https://chat.whatsapp.com/..."/>
            <label>Observações</label>
            <textarea rows={4} maxLength={500} value={notes} onChange={event => setNotes(event.target.value)} placeholder="Ex.: grupo de ofertas de moda fitness"/>
            <button className="primary-button" disabled={saving}>{saving ? <LoaderCircle className="spin" size={16}/> : <Plus size={16}/>} Salvar grupo</button>
          </form>
          <section className="template-list">
            <div className="panel-heading"><div><h3>Grupos cadastrados</h3><p>{items.length} grupo(s) · {activeCount} ativo(s) · {pausedCount} pausado(s)</p></div></div>
            {!loading && items.length > 0 && <><input type="search" aria-label="Buscar grupo" value={searchTerm} onChange={event => setSearchTerm(event.target.value)} placeholder="Buscar grupo ou observação..." style={{ width: "100%", marginBottom: 10 }}/><select aria-label="Filtrar grupos por situação" value={statusFilter} onChange={event => setStatusFilter(event.target.value)} style={{ width: "100%", marginBottom: 14 }}><option value="ALL">Todos os grupos</option><option value="ACTIVE">Somente ativos</option><option value="PAUSED">Somente pausados</option></select></>}
            {loading ? <div className="products-empty">Carregando...</div> : items.length === 0 ? (
              <div className="products-empty"><div className="products-empty-icon"><Users size={24}/></div><strong>Nenhum grupo cadastrado</strong><p>Adicione seus grupos para organizar os destinos das divulgações.</p></div>
            ) : visibleItems.length === 0 ? <div className="products-empty"><strong>Nenhum grupo encontrado</strong><p>Altere a busca ou o filtro para visualizar seus grupos.</p></div> : visibleItems.map(group => (
              <article className="template-card" key={group.id}>
                <div className="template-card-top">
                  <strong>{group.name}</strong>
                  <div>
                    {group.inviteUrl && <a className="delete-product" title="Abrir convite" href={group.inviteUrl} target="_blank" rel="noreferrer"><ExternalLink size={15}/></a>}
                    <button className="delete-product" type="button" disabled={!!updatingGroupId || !!deletingGroupId} title={updatingGroupId === group.id ? "Atualizando..." : group.active ? "Pausar grupo" : "Ativar grupo"} onClick={() => void toggleActive(group)}>{updatingGroupId === group.id ? <LoaderCircle className="spin" size={15}/> : group.active ? <PauseCircle size={15}/> : <PlayCircle size={15}/>}</button>
                    <button className="delete-product" type="button" disabled={!!updatingGroupId || !!deletingGroupId} title={deletingGroupId === group.id ? "Excluindo..." : "Excluir grupo"} onClick={() => void remove(group.id)}>{deletingGroupId === group.id ? <LoaderCircle className="spin" size={15}/> : <Trash2 size={15}/>}</button>
                  </div>
                </div>
                {group.notes && <p>{group.notes}</p>}
                <span className="category-chip">{group.active ? "Ativo na lista" : "Pausado"}</span>
              </article>
            ))}
          </section>
        </div>
        <p className="auth-hint" style={{ marginTop: 18 }}>O cadastro organiza seus grupos; ainda não conecta o WhatsApp nem envia mensagens automaticamente.</p>
      </section>
    </main>
  );
}
