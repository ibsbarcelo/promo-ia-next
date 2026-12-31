"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Images, LoaderCircle, Plus, Trash2, CheckCircle2 } from "lucide-react";

type BatchItem = { id: string; file: File; preview: string; mediaUrl: string; caption: string; uploading: boolean; error: string };

export default function PublicationBatchPage() {
  const [items, setItems] = useState<BatchItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(""); setNotice("");
    const chosen = Array.from(files);
    const valid = chosen.filter(file => ["image/jpeg", "image/png", "image/webp"].includes(file.type) && file.size <= 10 * 1024 * 1024);
    if (valid.length !== chosen.length) setError("Alguns arquivos foram ignorados. Use JPG, PNG ou WebP de até 10 MB.");
    const added: BatchItem[] = valid.map(file => ({ id: crypto.randomUUID(), file, preview: URL.createObjectURL(file), mediaUrl: "", caption: "", uploading: true, error: "" }));
    setItems(old => [...old, ...added]);
    for (const item of added) {
      try {
        const form = new FormData(); form.append("file", item.file);
        const response = await fetch("/api/media/upload", { method: "POST", body: form });
        const data = await response.json();
        if (!response.ok || !data.url) throw new Error(data.error || "Falha ao enviar imagem.");
        setItems(old => old.map(row => row.id === item.id ? { ...row, mediaUrl: data.url, uploading: false } : row));
      } catch (e) {
        setItems(old => old.map(row => row.id === item.id ? { ...row, uploading: false, error: e instanceof Error ? e.message : "Falha no upload." } : row));
      }
    }
  }

  function update(id: string, patch: Partial<BatchItem>) {
    setItems(old => old.map(item => item.id === id ? { ...item, ...patch } : item));
  }

  function remove(id: string) {
    setItems(old => {
      const item = old.find(row => row.id === id);
      if (item) URL.revokeObjectURL(item.preview);
      return old.filter(row => row.id !== id);
    });
  }

  async function saveAll() {
    setSaving(true); setError(""); setNotice("");
    let saved = 0;
    for (const item of items) {
      try {
        const response = await fetch("/api/publications", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ channel: "INSTAGRAM", mediaUrl: item.mediaUrl, message: item.caption.trim() })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Não foi possível salvar.");
        saved++;
      } catch (e) {
        setError("Foram salvas " + saved + " de " + items.length + " publicações. " + (e instanceof Error ? e.message : "Verifique o item que falhou."));
        break;
      }
    }
    if (saved === items.length && saved > 0) {
      setNotice(saved + " publicações foram salvas como rascunho. Cada imagem ficou com sua própria legenda.");
      items.forEach(item => URL.revokeObjectURL(item.preview));
      setItems([]);
    }
    setSaving(false);
  }

  const ready = items.length > 0 && items.every(item => item.mediaUrl && item.caption.trim() && !item.uploading && !item.error);
  return <main className="products-page">
    <header className="products-top"><Link href="/publications" className="back-link"><ArrowLeft size={17}/> Voltar às publicações</Link><span className="products-brand">Promo IA</span></header>
    <section className="products-content">
      <div className="products-title-row"><div><div className="products-eyebrow">DIVULGAÇÃO</div><h1>Publicação em lote</h1><p>Adicione várias ofertas. Cada imagem terá sua própria legenda e será salva como um rascunho separado no Instagram.</p></div></div>
      {notice && <div className="products-success"><CheckCircle2 size={18}/> {notice}</div>}
      {error && <div className="products-error">{error}</div>}
      <section className="panel template-form">
        <div className="panel-heading"><div><h3>Selecionar imagens</h3><p>JPG, PNG ou WebP · até 10 MB por imagem</p></div><Images size={20}/></div>
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={saving} onChange={e => { void addFiles(e.target.files); e.currentTarget.value = ""; }}/>
      </section>
      {items.map((item, index) => <article className="panel template-form" key={item.id}>
        <div className="panel-heading"><div><h3>Oferta {index + 1}</h3><p>{item.file.name}</p></div><button type="button" className="delete-product" onClick={() => remove(item.id)} disabled={saving}><Trash2 size={17}/></button></div>
        <img src={item.preview} alt={"Prévia da oferta " + (index + 1)} style={{ display: "block", width: "100%", maxHeight: 300, objectFit: "contain", borderRadius: 10 }}/>
        {item.uploading ? <p className="auth-hint"><LoaderCircle className="spin" size={15}/> Enviando imagem...</p> : item.error ? <p className="products-error">{item.error}</p> : <p className="auth-hint">Imagem enviada e pronta.</p>}
        <label>Legenda da oferta {index + 1} *</label>
        <textarea rows={7} value={item.caption} onChange={e => update(item.id, { caption: e.target.value })} placeholder="Escreva a legenda desta oferta..."/>
      </article>)}
      {items.length > 0 && <button className="primary-button" type="button" disabled={!ready || saving} onClick={() => void saveAll()}>{saving ? <LoaderCircle className="spin" size={16}/> : <Plus size={16}/>} Salvar {items.length} rascunho(s) no Instagram</button>}
    </section>
  </main>;
}
