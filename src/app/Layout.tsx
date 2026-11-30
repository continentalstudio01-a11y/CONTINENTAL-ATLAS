import { useState, useEffect, useRef, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Plus, MoreHorizontal, Cloud, CloudOff, RefreshCw, HardDrive,
  UserPlus, CalendarPlus, ListPlus, CircleDollarSign, Sparkles,
  Search, Bell, Moon, Sun, Settings, Grid, Bot, Smartphone
} from 'lucide-react';
import { SECOES, NAV_CELULAR } from './secoes';
import { Botao, Modal, Chip } from '../componentes/ui';
import { useConfig, useStatusSync, usePreferencias, definirTema } from '../lib/hooks';
import { VERSAO_SISTEMA, DATA_VERSAO } from '../lib/versao';
import { sincronizar } from '../lib/sync';
import {
  EVENTO_NOTIFS,
  carregarConfigNotifs,
  contarNaoLidas,
  verificarNotificacoesAgora,
  type NotificacaoItem,
} from '../lib/notificacoes';

function Logo({ espresso }: { espresso?: boolean }) {
  const cfg = useConfig();
  if (cfg?.logo_url) return <img className="logo" src={cfg.logo_url} alt="" />;
  if (espresso) {
    return (
      <span style={{ width: 38, height: 38, borderRadius: 12, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
        <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <path d="M16 3L21.5 8.5L16 14L10.5 8.5L16 3Z" fill="#34D399" />
          <path d="M29 16L23.5 21.5L18 16L23.5 10.5L29 16Z" fill="#10B981" />
          <path d="M16 29L10.5 23.5L16 18L21.5 23.5L16 29Z" fill="#059669" />
          <path d="M3 16L8.5 10.5L14 16L8.5 21.5L3 16Z" fill="#6EE7B7" />
        </svg>
      </span>
    );
  }
  return (
    <span className="logo" aria-hidden="true">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
        <circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3.5 9h17M3.5 15h17" strokeLinecap="round" />
      </svg>
    </span>
  );
}

function IndicadorSync() {
  const s = useStatusSync();
  if (s.modo === 'local') return <span className="chip so-desktop" title="Dados só neste aparelho"><HardDrive size={14} /> Modo local</span>;
  if (!s.online) return <span className="chip" data-cor="atencao" title={`${s.pendentes} alterações esperando internet`}><CloudOff size={14} /> Sem internet</span>;
  if (s.erro) return <span className="chip" data-cor="erro" title={s.erro}><CloudOff size={14} /> Erro sync</span>;
  if (s.sincronizando) return <span className="chip so-desktop"><RefreshCw size={14} /> Sincronizando</span>;
  return <span className="chip so-desktop" data-cor="ok" title={`Nuvem conectada: ${s.emailUsuario || 'Ativa'}`}><Cloud size={14} /> Nuvem OK</span>;
}

export function Layout({ children }: { children: ReactNode }) {
  const [mais, setMais] = useState(false);
  const [novo, setNovo] = useState(false);
  const [temNovaVersao, setTemNovaVersao] = useState(false);
  const [busca, setBusca] = useState('');
  const [buscaAberta, setBuscaAberta] = useState(false);
  const [modalInstalar, setModalInstalar] = useState(false);
  const [promptInstalar, setPromptInstalar] = useState<{ prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> } | null>(null);
  const [naoLidas, setNaoLidas] = useState(() => contarNaoLidas());
  const [toastNotif, setToastNotif] = useState<NotificacaoItem | null>(null);
  const inputBuscaRef = useRef<HTMLInputElement>(null);

  const navegar = useNavigate();
  const cfg = useConfig();
  const { tema } = usePreferencias();
  const isEspresso = tema === 'espresso' || tema === 'crimson' || tema === 'obsidian';

  const principais = SECOES.filter((sec) => sec.principal);
  const ir = (rota: string) => { setNovo(false); setMais(false); setBuscaAberta(false); setBusca(''); navegar(rota); };

  const resultadosBusca = busca.trim()
    ? SECOES.filter((s) => s.rotulo.toLowerCase().includes(busca.toLowerCase()) || s.rota.toLowerCase().includes(busca.toLowerCase()))
    : [];

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        setTemNovaVersao(true);
      });
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPromptInstalar(e as unknown as { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> });
    };
    window.addEventListener('beforeinstallprompt', onPrompt);

    // Monitoramento de notificações em tempo real (a cada 30s)
    const checar = () => {
      if (carregarConfigNotifs().tempoReal) {
        verificarNotificacoesAgora().catch(() => {});
      }
    };
    checar();
    const intervalo = setInterval(checar, 30000);
    const onAtualizaNotifs = () => setNaoLidas(contarNaoLidas());
    const onNovaNotif = (ev: Event) => {
      const lista = (ev as CustomEvent<NotificacaoItem[]>).detail;
      if (lista && lista[0]) {
        setToastNotif(lista[0]);
        setTimeout(() => setToastNotif(null), 6500);
      }
    };
    window.addEventListener(EVENTO_NOTIFS, onAtualizaNotifs);
    window.addEventListener('atlas:nova-notificacao', onNovaNotif);

    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      clearInterval(intervalo);
      window.removeEventListener(EVENTO_NOTIFS, onAtualizaNotifs);
      window.removeEventListener('atlas:nova-notificacao', onNovaNotif);
    };
  }, []);

  const instalarNoCelular = async () => {
    if (promptInstalar) {
      await promptInstalar.prompt();
      await promptInstalar.userChoice.catch(() => {});
      setPromptInstalar(null);
      return;
    }
    setMais(false);
    setModalInstalar(true);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.code === 'Space' || e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        inputBuscaRef.current?.focus();
        setBuscaAberta(true);
      }
      if (e.key === 'Escape') setBuscaAberta(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const recarregarLimpo = () => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then((regs) => {
        regs.forEach((r) => r.unregister());
      });
    }
    window.location.reload();
  };

  const alternarTemaRapido = () => {
    if (tema === 'espresso') definirTema('crimson');
    else if (tema === 'crimson') definirTema('obsidian');
    else definirTema('espresso');
  };

  return (
    <>
      {temNovaVersao && (
        <div style={{ background: 'var(--primario)', color: '#fff', padding: '10px 16px', textAlign: 'center', fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, position: 'sticky', top: 0, zIndex: 10000 }}>
          <Sparkles size={16} />
          <span>Nova versão disponível (v{VERSAO_SISTEMA})!</span>
          <button
            onClick={recarregarLimpo}
            style={{ background: '#fff', color: '#14110f', border: 'none', borderRadius: 999, padding: '4px 12px', fontWeight: 700, cursor: 'pointer', fontSize: 12 }}
          >
            Atualizar Agora
          </button>
        </div>
      )}

      {isEspresso ? (
        <div className="espresso-wrap">
          <div className="dashboard-shell">
            {/* SIDEBAR VERTICAL ESQUERDA */}
            <aside className="sidebar-espresso" aria-label="Navegação lateral">
              <Link to="/" title="Continental Atlas" style={{ textDecoration: 'none' }}>
                <Logo espresso />
              </Link>

              <nav style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                {principais.map((sec) => (
                  <NavLink
                    key={sec.rota}
                    to={sec.rota}
                    end={sec.rota === '/'}
                    className={({ isActive }) => `sidebar-nav-btn ${isActive ? 'ativo' : ''}`}
                    title={sec.rotulo}
                  >
                    <sec.icone size={19} strokeWidth={1.9} />
                  </NavLink>
                ))}
                <NavLink
                  to="/ai"
                  className={({ isActive }) => `sidebar-nav-btn ${isActive ? 'ativo' : ''}`}
                  title="AI Copilot (ChatGPT & Grok)"
                >
                  <Bot size={19} strokeWidth={1.9} />
                </NavLink>
                <button
                  className="sidebar-nav-btn"
                  onClick={() => setMais(true)}
                  title="Todos os Módulos"
                >
                  <Grid size={19} strokeWidth={1.9} />
                </button>
              </nav>

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                <NavLink
                  to="/notificacoes"
                  className={({ isActive }) => `sidebar-nav-btn ${isActive ? 'ativo' : ''}`}
                  title="Notificações"
                >
                  {naoLidas > 0 && <span style={{ position: 'absolute', top: 7, right: 7, width: 8, height: 8, borderRadius: '50%', background: 'var(--primario)' }} />}
                  <Bell size={18} strokeWidth={1.9} />
                </NavLink>
                <NavLink
                  to="/configuracoes"
                  className={({ isActive }) => `sidebar-nav-btn ${isActive ? 'ativo' : ''}`}
                  title="Configurações"
                >
                  <Settings size={18} strokeWidth={1.9} />
                </NavLink>
              </div>
            </aside>

            {/* ÁREA PRINCIPAL (TOP HEADER + CONTEÚDO) */}
            <div className="espresso-main">
              <header className="espresso-topbar">
                {/* Busca rápida + Dropdown */}
                <div style={{ position: 'relative', width: 'min(380px, 100%)' }}>
                  <div className="espresso-search">
                    <Search size={16} color="#9c958e" style={{ flexShrink: 0 }} />
                    <input
                      ref={inputBuscaRef}
                      type="text"
                      value={busca}
                      onFocus={() => setBuscaAberta(true)}
                      onChange={(e) => { setBusca(e.target.value); setBuscaAberta(true); }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && resultadosBusca[0]) ir(resultadosBusca[0].rota);
                      }}
                      placeholder="Buscar módulo ou cliente..."
                    />
                    <span className="espresso-kbd">⌘ + Space</span>
                  </div>

                  {buscaAberta && resultadosBusca.length > 0 && (
                    <div
                      className="fintech-card"
                      style={{
                        position: 'absolute',
                        top: 'calc(100% + 8px)',
                        left: 0,
                        right: 0,
                        padding: 8,
                        zIndex: 40,
                        borderRadius: 16,
                      }}
                    >
                      {resultadosBusca.slice(0, 7).map((sec) => (
                        <button
                          key={sec.rota}
                          onClick={() => ir(sec.rota)}
                          style={{
                            width: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                            padding: '9px 12px',
                            borderRadius: 10,
                            border: 0,
                            background: 'transparent',
                            color: '#f5f5f4',
                            cursor: 'pointer',
                            textAlign: 'left',
                            fontSize: 13,
                          }}
                          onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(232,108,37,0.16)')}
                          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                        >
                          <sec.icone size={16} color="#e86c25" />
                          <span style={{ fontWeight: 600 }}>{sec.rotulo}</span>
                          <span style={{ marginLeft: 'auto', fontSize: 11, color: '#8d857e' }}>{sec.rota}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Controles Direitos */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginLeft: 'auto', flexWrap: 'wrap' }}>
                  <span
                    title={`Versão do Sistema: ${VERSAO_SISTEMA} (${DATA_VERSAO})`}
                    style={{
                      fontSize: 11,
                      padding: '4px 10px',
                      borderRadius: 999,
                      background: 'color-mix(in srgb, var(--primario) 16%, transparent)',
                      color: 'var(--destaque)',
                      fontWeight: 700,
                      border: '1px solid color-mix(in srgb, var(--primario) 35%, transparent)',
                    }}
                  >
                    v{VERSAO_SISTEMA}
                  </span>

                  <IndicadorSync />

                  <button
                    className="espresso-icon-btn"
                    onClick={() => sincronizar().catch(() => {})}
                    title="Sincronizar agora"
                  >
                    <RefreshCw size={15} />
                  </button>

                  <Link to="/notificacoes" className="espresso-icon-btn" title="Notificações">
                    {naoLidas > 0 && (
                      <span
                        style={{
                          position: 'absolute',
                          top: -4,
                          right: -4,
                          minWidth: 17,
                          height: 17,
                          padding: '0 4px',
                          borderRadius: 999,
                          background: 'var(--primario)',
                          color: 'var(--primario-texto)',
                          fontSize: 10,
                          fontWeight: 800,
                          display: 'grid',
                          placeItems: 'center',
                        }}
                      >
                        {naoLidas > 99 ? '99+' : naoLidas}
                      </span>
                    )}
                    <Bell size={15} />
                  </Link>

                  <button
                    className="espresso-icon-btn"
                    onClick={alternarTemaRapido}
                    title="Alternar estilo (Espresso / Crimson / Obsidian)"
                  >
                    <Moon size={15} />
                  </button>

                  <button
                    onClick={() => setNovo(true)}
                    className="so-desktop"
                    style={{
                      height: 40,
                      padding: '0 18px',
                      borderRadius: 999,
                      border: 0,
                      background: 'var(--primario)',
                      color: 'var(--primario-texto)',
                      fontWeight: 600,
                      fontSize: 13,
                      cursor: 'pointer',
                      boxShadow: '0 8px 20px color-mix(in srgb, var(--primario) 35%, transparent)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <Plus size={16} /> Novo
                  </button>

                  <Link
                    to="/configuracoes"
                    className="so-desktop"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '4px 12px 4px 6px',
                      borderRadius: 999,
                      background: 'rgba(28,23,20,0.75)',
                      border: '1px solid rgba(255,255,255,0.07)',
                      textDecoration: 'none',
                    }}
                  >
                    <span
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: '50%',
                        background: 'linear-gradient(135deg, #e86c25, #9a3412)',
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: 12,
                        fontWeight: 700,
                        color: '#fff',
                      }}
                    >
                      {(cfg?.empresa_nome || 'CA').slice(0, 2).toUpperCase()}
                    </span>
                    <span style={{ textAlign: 'left', lineHeight: 1.2 }}>
                      <span style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#fff' }}>
                        {cfg?.empresa_nome || 'Continental Atlas'}
                      </span>
                      <span style={{ display: 'block', fontSize: 10, color: '#8d857e' }}>@studio_admin</span>
                    </span>
                  </Link>
                </div>
              </header>

              <main style={{ width: '100%', minWidth: 0 }}>{children}</main>
            </div>
          </div>
        </div>
      ) : (
        <>
          <header className="topo">
            <Link to="/" className="topo-marca" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Logo />
              <span className="marca">Continental Atlas</span>
              <span
                title={`Versão do Sistema: ${VERSAO_SISTEMA} (${DATA_VERSAO})`}
                style={{
                  fontSize: 10,
                  padding: '2px 8px',
                  borderRadius: 20,
                  background: 'rgba(74, 120, 176, 0.18)',
                  color: 'var(--destaque)',
                  fontWeight: 800,
                  border: '1px solid rgba(74, 120, 176, 0.35)',
                  letterSpacing: '0.5px',
                }}
              >
                v{VERSAO_SISTEMA}
              </span>
            </Link>
            <nav className="nav-pilula vidro-pilula" aria-label="Seções principais">
              {principais.map((sec) => (
                <NavLink key={sec.rota} to={sec.rota} end={sec.rota === '/'} className={({ isActive }) => `nav-item ${isActive ? 'ativo' : ''}`} title={sec.rotulo}>
                  <sec.icone size={18} strokeWidth={1.7} /><span className="rot">{sec.rotulo}</span>
                </NavLink>
              ))}
              <button className="nav-item" onClick={() => setMais(true)} title="Mais"><MoreHorizontal size={18} strokeWidth={1.7} /><span className="rot">Mais</span></button>
            </nav>
            <div className="topo-acoes">
              <IndicadorSync />
              <button className="btn-fantasma btn-icone so-desktop" onClick={alternarTemaRapido} title="Ativar Tema Espresso">
                <Sun size={16} />
              </button>
              <Botao variante="primario" className="so-desktop" onClick={() => setNovo(true)}>Novo</Botao>
            </div>
          </header>

          <main className="conteudo">{children}</main>
        </>
      )}

      {/* NAVEGAÇÃO CELULAR */}
      <nav className="nav-baixo vidro-pilula" aria-label="Navegação">
        {NAV_CELULAR.map((rota) => {
          const sec = SECOES.find((x) => x.rota === rota);
          if (!sec) return null;
          return (
            <NavLink key={rota} to={rota} end={rota === '/'} className={({ isActive }) => `nav-item ${isActive ? 'ativo' : ''}`}>
              <sec.icone size={20} strokeWidth={1.7} /><span className="rot">{sec.rotulo}</span>
            </NavLink>
          );
        })}
        <button className="nav-item" onClick={() => setMais(true)}><MoreHorizontal size={20} strokeWidth={1.7} /><span className="rot">Mais</span></button>
      </nav>
      <button className="fab" aria-label="Criar" onClick={() => setNovo(true)}><Plus size={26} strokeWidth={1.8} /></button>

      <Modal titulo="Todas as Seções" aberto={mais} aoFechar={() => setMais(false)}>
        <div className="grade-mais">
          {SECOES.map((sec) => (
            <button key={sec.rota} className="mais-item" onClick={() => ir(sec.rota)} style={{ cursor: 'pointer', textAlign: 'left' }}>
              <sec.icone size={22} strokeWidth={1.7} />
              <span style={{ fontWeight: 500 }}>{sec.rotulo}</span>
              {sec.fase && <Chip>Fase {sec.fase}</Chip>}
            </button>
          ))}
        </div>
        <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--linha)', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 12, color: 'var(--texto-secundario)', marginBottom: 4 }}>
            Continental Atlas · Versão <strong>v{VERSAO_SISTEMA}</strong> ({DATA_VERSAO})
          </div>
          <Botao variante="primario" onClick={instalarNoCelular} style={{ width: '100%', fontSize: 13 }}>
            <Smartphone size={15} /> Instalar App no Celular (Android / iPhone)
          </Botao>
          <Botao onClick={recarregarLimpo} style={{ width: '100%', fontSize: 13 }}>
            <RefreshCw size={14} style={{ marginRight: 6 }} /> Limpar Cache e Recarregar Versão Mais Recente
          </Botao>
        </div>
      </Modal>

      <Modal titulo="Instalar Continental Atlas no Celular" aberto={modalInstalar} aoFechar={() => setModalInstalar(false)}>
        <div className="coluna" style={{ gap: 14, fontSize: 14, lineHeight: 1.6 }}>
          <p style={{ margin: 0, color: 'var(--texto-secundario)' }}>
            O Continental Atlas funciona como um <strong>aplicativo nativo (PWA)</strong> no celular, em tela cheia e com suporte offline:
          </p>
          <div className="card-medio" style={{ background: 'var(--campo)', border: '1px solid var(--vidro-borda)' }}>
            <strong>📱 No iPhone (Safari):</strong>
            <ol style={{ margin: '8px 0 0', paddingLeft: 20 }}>
              <li>Abra o site no <strong>Safari</strong></li>
              <li>Toque no ícone <strong>Compartilhar</strong> (quadrado com seta para cima)</li>
              <li>Role e toque em <strong>"Adicionar à Tela de Início"</strong></li>
            </ol>
          </div>
          <div className="card-medio" style={{ background: 'var(--campo)', border: '1px solid var(--vidro-borda)' }}>
            <strong>🤖 No Android (Chrome):</strong>
            <ol style={{ margin: '8px 0 0', paddingLeft: 20 }}>
              <li>Toque nos <strong>3 pontinhos (⋮)</strong> no canto superior direito</li>
              <li>Toque em <strong>"Instalar aplicativo"</strong> ou <strong>"Adicionar à tela inicial"</strong></li>
            </ol>
          </div>
        </div>
      </Modal>

      <Modal titulo="Criar" aberto={novo} aoFechar={() => setNovo(false)}>
        <div className="lista">
          <button className="item" onClick={() => ir('/clientes/novo')}><UserPlus size={20} strokeWidth={1.7} /><span className="titulo">Novo cliente</span></button>
          <button className="item" onClick={() => ir('/funil')}><span className="titulo">Novo lead (Funil)</span></button>
          <button className="item" onClick={() => ir('/propostas')}><span className="titulo">Nova proposta comercial</span></button>
          <button className="item" onClick={() => ir('/campanhas')}><span className="titulo">Registrar métricas / tracking</span></button>
          <button className="item" onClick={() => ir('/agenda?novo=1')}><CalendarPlus size={20} strokeWidth={1.7} /><span className="titulo">Novo evento</span></button>
          <button className="item" onClick={() => ir('/tarefas?novo=1')}><ListPlus size={20} strokeWidth={1.7} /><span className="titulo">Nova tarefa</span></button>
          <button className="item" onClick={() => ir('/financeiro?novo=1')}><CircleDollarSign size={20} strokeWidth={1.7} /><span className="titulo">Novo lançamento</span></button>
        </div>
      </Modal>

      {toastNotif && (
        <div
          onClick={() => {
            const dest = toastNotif.link;
            setToastNotif(null);
            if (dest.startsWith('http')) window.open(dest, '_blank', 'noopener,noreferrer');
            else navegar(dest);
          }}
          className="fintech-card"
          style={{
            position: 'fixed',
            top: 20,
            right: 20,
            zIndex: 9999,
            width: 'min(340px, calc(100vw - 32px))',
            padding: '14px 16px',
            borderRadius: 16,
            border: '1px solid var(--primario)',
            boxShadow: '0 18px 42px rgba(0,0,0,0.65)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'flex-start',
            gap: 10,
          }}
        >
          <Bell size={18} color="var(--primario)" style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 13, fontWeight: 700 }}>{toastNotif.titulo}</div>
            <div style={{ fontSize: 12, color: 'var(--texto-secundario)', marginTop: 2 }}>{toastNotif.corpo}</div>
          </div>
          <button
            onClick={(e) => { e.stopPropagation(); setToastNotif(null); }}
            style={{ background: 'none', border: 0, color: 'var(--texto-secundario)', cursor: 'pointer', fontSize: 14 }}
          >
            ✕
          </button>
        </div>
      )}
    </>
  );
}
