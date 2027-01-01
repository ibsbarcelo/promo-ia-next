"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, Search, Package, Trash2, ExternalLink, X, LoaderCircle, Send } from "lucide-react";

type Product = { id:string; name:string; url:string; category:string; currentPrice:string|null; oldPrice:string|null; commission:string|null; notes:string|null; createdAt:string };
const empty = { name:"", url:"", category:"Fitness", currentPrice:"", oldPrice:"", commission:"", notes:"" };
const brl = (v:string|null) => v === null ? "—" : Number(v).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});

export default function ProductsPage() {
  const [products,setProducts] = useState<Product[]>([]);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [showForm,setShowForm] = useState(false);
  const [search,setSearch] = useState("");
  const [error,setError] = useState("");
  const [form,setForm] = useState(empty);

  async function load() {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/products");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Falha ao carregar produtos.");
      setProducts(data);
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível carregar os produtos."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  async function submit(e:FormEvent) {
    e.preventDefault(); setSaving(true); setError("");
    try {
      const response = await fetch("/api/products",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(form)});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível salvar.");
      setProducts(old => [data,...old]); setForm(empty); setShowForm(false);
    } catch(e) { setError(e instanceof Error ? e.message : "Erro ao salvar."); }
    finally { setSaving(false); }
  }
  async function remove(id:string) {
    if (!window.confirm("Excluir este produto do catálogo?")) return;
    const response = await fetch("/api/products/"+id,{method:"DELETE"});
    if (response.ok) setProducts(old=>old.filter(p=>p.id!==id));
    else setError("Não foi possível excluir o produto.");
  }
  const filtered = products.filter(p => (p.name+" "+p.category).toLowerCase().includes(search.toLowerCase()));

  return <main className="products-page">
    <header className="products-top"><Link href="/" className="back-link"><ArrowLeft size={17}/> Voltar ao painel</Link><span className="products-brand">Promo IA</span></header>
    <section className="products-content">
      <div className="products-title-row"><div><div className="products-eyebrow">CATÁLOGO</div><h1>Produtos</h1><p>Cadastre e organize os produtos que deseja divulgar.</p></div><button className="primary-button" onClick={()=>{setError("");setShowForm(true)}}><Plus size={17}/> Novo produto</button></div>
      <div className="products-toolbar"><div className="products-count"><Package size={18}/><strong>{products.length}</strong><span>{products.length===1?"produto cadastrado":"produtos cadastrados"}</span></div><div className="products-search"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar produto ou categoria..."/></div></div>
      {error && <div className="products-error">{error}</div>}
      {loading ? <div className="products-empty"><LoaderCircle className="spin" size={24}/><strong>Carregando catálogo...</strong></div> :
      filtered.length===0 ? <div className="products-empty"><div className="products-empty-icon"><Package size={25}/></div><strong>{products.length===0?"Seu catálogo está vazio":"Nenhum produto encontrado"}</strong><p>{products.length===0?"Cadastre o primeiro produto para começar a organizar suas ofertas.":"Tente buscar por outro nome ou categoria."}</p>{products.length===0 && <button className="primary-button" onClick={()=>setShowForm(true)}><Plus size={16}/> Cadastrar primeiro produto</button>}</div> :
      <div className="products-table-wrap"><table className="products-table"><thead><tr><th>PRODUTO</th><th>CATEGORIA</th><th>PREÇO ATUAL</th><th>PREÇO ANTERIOR</th><th>COMISSÃO</th><th></th></tr></thead><tbody>{filtered.map(p=><tr key={p.id}><td><div className="product-name">{p.name}</div><a className="product-url" href={p.url} target="_blank" rel="noreferrer">Abrir link <ExternalLink size={11}/></a></td><td><span className="category-chip">{p.category}</span></td><td className="price-current">{brl(p.currentPrice)}</td><td className="price-old">{brl(p.oldPrice)}</td><td>{p.commission===null?"—":p.commission+"%"}</td><td><div style={{display:"flex",gap:4,alignItems:"center"}}><Link className="delete-product" title="Preparar oferta para WhatsApp" href={"/publications?productId="+encodeURIComponent(p.id)}><Send size={16}/></Link><button className="delete-product" title="Excluir produto" onClick={()=>void remove(p.id)}><Trash2 size={16}/></button></div></td></tr>)}</tbody></table></div>}
    </section>
    {showForm && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowForm(false)}}><section className="product-modal"><div className="modal-heading"><div><span className="products-eyebrow">NOVO CADASTRO</span><h2>Cadastrar produto</h2><p>Preencha as informações para incluir no catálogo.</p></div><button className="modal-close" onClick={()=>setShowForm(false)}><X size={19}/></button></div><form onSubmit={submit}><label>Nome do produto *</label><input required maxLength={180} value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Ex.: Tênis de corrida..."/><label>Link do produto *</label><input required type="url" value={form.url} onChange={e=>setForm({...form,url:e.target.value})} placeholder="https://..."/><div className="form-two"><div><label>Categoria</label><select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{["Fitness","Moda","Calçados","Beleza","Casa e utilidades","Eletrônicos","Outros"].map(c=><option key={c}>{c}</option>)}</select></div><div><label>Comissão (%)</label><input type="number" min="0" max="100" step="0.01" value={form.commission} onChange={e=>setForm({...form,commission:e.target.value})} placeholder="Ex.: 8"/></div></div><div className="form-two"><div><label>Preço atual (R$)</label><input type="number" min="0" step="0.01" value={form.currentPrice} onChange={e=>setForm({...form,currentPrice:e.target.value})} placeholder="0,00"/></div><div><label>Preço anterior (R$)</label><input type="number" min="0" step="0.01" value={form.oldPrice} onChange={e=>setForm({...form,oldPrice:e.target.value})} placeholder="0,00"/></div></div><label>Observações</label><textarea rows={3} value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} placeholder="Cupom, variação, tamanho ou informação importante..."/>{error && <div className="products-error">{error}</div>}<div className="modal-actions"><button type="button" className="cancel-button" onClick={()=>setShowForm(false)}>Cancelar</button><button className="primary-button" disabled={saving}>{saving?<LoaderCircle className="spin" size={16}/>:<Plus size={16}/>} Salvar produto</button></div></form></section></div>}
  </main>;
}