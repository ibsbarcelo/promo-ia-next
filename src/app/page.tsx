"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard, Search, Package, Send, Users, Settings, Sparkles, MessageSquareText,
  Bell, ChevronDown, Plus, ArrowUpRight, Clock3, CircleCheck, LogOut,
  MessageCircle, ChartNoAxesCombined, Menu, X
} from "lucide-react";

const navigation = [
  { label: "Visão geral", icon: LayoutDashboard },
  { label: "Garimpar ofertas", icon: Search },
  { label: "Produtos", icon: Package },
  { label: "Publicações", icon: Send },
  { label: "Modelos", icon: MessageSquareText },
  { label: "Meus grupos", icon: Users },
  { label: "Automação", icon: Clock3 },
  { label: "Configurações", icon: Settings }
];

const stats = [
  { label: "Produtos cadastrados", key: "products", note: "Seu catálogo começa aqui", icon: Package },
  { label: "Ofertas prontas", key: "offers", note: "Aguardando publicação", icon: Sparkles },
  { label: "Publicações", key: "publications", note: "Nenhuma publicação ainda", icon: Send },
  { label: "Grupos conectados", key: "groups", note: "Conecte seus grupos", icon: Users },
  { label: "Modelos salvos", key: "templates", note: "Mensagens reutilizáveis", icon: MessageSquareText }
];

export default function Home() {
  const router = useRouter();
  const [active, setActive] = useState("Visão geral");
  const [menuOpen, setMenuOpen] = useState(false);
  const [counts, setCounts] = useState({ products: 0, offers: 0, publications: 0, groups: 0, templates: 0 });

  useEffect(() => {
    let active = true;
    async function loadDashboard() {
      try {
        const responses = await Promise.all([
          fetch("/api/products", { cache: "no-store" }),
          fetch("/api/publications", { cache: "no-store" }),
          fetch("/api/groups", { cache: "no-store" }),
          fetch("/api/templates", { cache: "no-store" })
        ]);
        if (responses.some((response) => !response.ok)) return;
        const [products, publications, groups, templates] = await Promise.all(responses.map((response) => response.json()));
        if (active) setCounts({
          products: Array.isArray(products) ? products.length : 0,
          offers: Array.isArray(publications) ? publications.filter((item: { status?: string }) => item.status === "APPROVED").length : 0,
          publications: Array.isArray(publications) ? publications.length : 0,
          groups: Array.isArray(groups) ? groups.length : 0,
          templates: Array.isArray(templates) ? templates.length : 0
        });
      } catch {
        // Keep the dashboard available if a summary request temporarily fails.
      }
    }
    loadDashboard();
    return () => { active = false; };
  }, []);

  return (
    <main className="app-shell">
      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><span>P</span><span>P</span></div>
          <div><strong>Promo IA</strong><small>Central inteligente</small></div>
          <button className="mobile-close" onClick={() => setMenuOpen(false)} aria-label="Fechar menu"><X size={19}/></button>
        </div>
        <div className="workspace-label">MENU PRINCIPAL</div>
        <nav>
          {navigation.map(({ label, icon: Icon }) => (
            <button key={label} className={`nav-item ${active === label ? "active" : ""}`} onClick={() => { setActive(label); setMenuOpen(false); if (label === "Produtos") router.push("/products"); if (label === "Publicações") router.push("/publications"); if (label === "Modelos") router.push("/templates"); if (label === "Meus grupos") router.push("/groups"); if (label === "Automação") router.push("/automation"); if (label === "Configurações") router.push("/settings"); }}>
              <Icon size={18}/><span>{label}</span>{label === "Publicações" && <i className="nav-dot"/>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><Sparkles size={17}/></div>
            <strong>Seu negócio, mais organizado.</strong>
            <p>Prepare suas ofertas e deixe a rotina de divulgação mais simples.</p>
          </div>
          <div className="profile">
            <div className="avatar">PP</div>
            <div><strong>Minha conta</strong><small>Plano inicial</small></div>
            <ChevronDown size={16}/>
          </div>
        </div>
      </aside>

      {menuOpen && <button className="scrim" onClick={() => setMenuOpen(false)} aria-label="Fechar menu"/>}
      <section className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Abrir menu"><Menu size={21}/></button>
            <div><span className="breadcrumb">Central de divulgação</span><span className="breadcrumb-sep">/</span><strong>{active}</strong></div>
          </div>
          <div className="top-actions">
            <span className="environment"><i/> Ambiente novo</span>
            <button className="icon-button" aria-label="Notificações"><Bell size={18}/><b/></button>
            <button className="logout-button" onClick={async()=>{await fetch("/api/auth/logout",{method:"POST"});window.location.href="/login";}}><LogOut size={15}/> Sair</button><div className="top-avatar">PP</div>
          </div>
        </header>

        <div className="content">
          <div className="welcome-row">
            <div>
              <div className="eyebrow"><Sparkles size={14}/> SEU ESPAÇO DE DIVULGAÇÃO</div>
              <h1>Vamos começar? <span>✦</span></h1>
              <p>Organize seus produtos, prepare ofertas e gerencie suas publicações em um só lugar.</p>
            </div>
            <button className="primary-button" onClick={() => router.push("/products")}><Plus size={17}/> Cadastrar produto</button>
          </div>

          <div className="stats-grid">
            {stats.map(({ label, key, note, icon: Icon }) => (
              <article className="stat-card" key={label}>
                <div className="stat-top"><span>{label}</span><div className="stat-icon"><Icon size={18}/></div></div>
                <div className="stat-value">{counts[key as keyof typeof counts]}</div>
                <div className="stat-note">{note}</div>
              </article>
            ))}
          </div>

          <div className="section-heading"><div><h2>Central de divulgação</h2><p>Seu fluxo de trabalho começa por aqui.</p></div><span className="status-pill"><i/> Tudo pronto para configurar</span></div>

          <div className="workflow-grid">
            <button className="workflow-card" onClick={() => setActive("Garimpar ofertas")}>
              <div className="workflow-icon pink"><Search size={20}/></div><span className="step">ETAPA 01</span>
              <h3>Encontre ofertas</h3><p>Busque oportunidades e reúna os produtos que deseja divulgar.</p><span className="card-link">Garimpar ofertas <ArrowUpRight size={15}/></span>
            </button>
            <button className="workflow-card" onClick={() => setActive("Produtos")}>
              <div className="workflow-icon gold"><Package size={20}/></div><span className="step">ETAPA 02</span>
              <h3>Organize produtos</h3><p>Cadastre preços, links, categorias e informações dos produtos.</p><span className="card-link">Abrir produtos <ArrowUpRight size={15}/></span>
            </button>
            <button className="workflow-card" onClick={() => router.push("/publications")}>
              <div className="workflow-icon violet"><Send size={20}/></div><span className="step">ETAPA 03</span>
              <h3>Prepare publicações</h3><p>Monte mensagens com seus modelos e revise antes de publicar.</p><span className="card-link">Ver publicações <ArrowUpRight size={15}/></span>
            </button>
            <button className="workflow-card" onClick={() => router.push("/groups")}>
              <div className="workflow-icon green"><MessageCircle size={20}/></div><span className="step">ETAPA 04</span>
              <h3>Gerencie grupos</h3><p>Organize os destinos das suas divulgações no WhatsApp.</p><span className="card-link">Meus grupos <ArrowUpRight size={15}/></span>
            </button>
          </div>

          <div className="bottom-grid">
            <section className="panel activity-panel">
              <div className="panel-heading"><div><h3>Atividade recente</h3><p>O que está acontecendo na sua central.</p></div><Clock3 size={18}/></div>
              <div className="empty-state"><div className="empty-icon"><ChartNoAxesCombined size={22}/></div><strong>Nenhuma atividade por enquanto</strong><p>Quando você cadastrar produtos e preparar publicações, verá seu histórico aqui.</p></div>
            </section>
            <section className="panel next-panel">
              <div className="panel-heading"><div><h3>Próximo passo</h3><p>Comece pelo essencial.</p></div><Sparkles size={18}/></div>
              <div className="next-content"><div className="next-check"><CircleCheck size={19}/></div><div><strong>Cadastre seu primeiro produto</strong><p>Adicione nome, preço e link para começar a montar suas ofertas.</p></div></div>
              <button className="secondary-button" onClick={() => setActive("Produtos")}>Ir para produtos <ArrowUpRight size={15}/></button>
            </section>
          </div>
          <footer>Promo IA <span>•</span> Sua central inteligente de divulgação</footer>
        </div>
      </section>
    </main>
  );
}