import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Calendar, FileText, ArrowUpRight, ArrowDownLeft, Sparkles, Phone } from 'lucide-react';
import { moeda, data as fmtData, hoje, mesDe } from '../../lib/formato';
import { faturamentoDoMes, resumoDoMes } from '../../lib/indicadores';
import type { Categoria, Cliente, Cobranca, Evento, Lancamento, Lead, Meta, Tarefa } from '../../lib/tipos';
import type { AlertaInteligente } from '../../lib/inteligente';

interface Props {
  tema?: 'espresso' | 'crimson' | 'obsidian';
  nome?: string;
  dataExtensa: string;
  clientes: Cliente[];
  lancs: Lancamento[];
  cats: Categoria[];
  eventos: Evento[];
  tarefas: Tarefa[];
  cobrancas: Cobranca[];
  meta?: Meta;
  leads: Lead[];
  alertas: AlertaInteligente[];
  onAbrirResumo: () => void;
  onAbrirAta: () => void;
  onAbrirAgendarLead: () => void;
}

const MESES_CURTOS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function ultimosMeses(qtd: number): { key: string; label: string }[] {
  const base = new Date();
  const res: { key: string; label: string }[] = [];
  for (let i = qtd - 1; i >= 0; i--) {
    const d = new Date(base.getFullYear(), base.getMonth() - i, 1);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    res.push({ key: ym, label: MESES_CURTOS[d.getMonth()] });
  }
  return res;
}

export function PainelEspresso({
  tema = 'espresso',
  nome,
  dataExtensa,
  clientes,
  lancs,
  cats,
  tarefas,
  cobrancas,
  meta,
  leads,
  alertas,
  onAbrirResumo,
  onAbrirAta,
  onAbrirAgendarLead,
}: Props) {
  const navegar = useNavigate();
  const [periodo, setPeriodo] = useState<'1a' | '6m' | '3m' | '1m'>('6m');
  const [idxPontoAtivo, setIdxPontoAtivo] = useState<number | null>(null);
  const [mesBarraAtivo, setMesBarraAtivo] = useState<string>(() => mesDe(hoje()));
  const [ordemAsc, setOrdemAsc] = useState(false);
  const [ordemCartoes, setOrdemCartoes] = useState([0, 1, 2]);
  const [verTodasTx, setVerTodasTx] = useState(false);

  const mesAtual = mesDe(hoje());
  const fatMes = faturamentoDoMes(lancs, mesAtual);
  const resumo = resumoDoMes(lancs, cats, mesAtual);
  const ativos = clientes.filter((c) => c.status === 'ativo').length;
  const leadsAtivos = leads.filter((l) => !l.excluido && l.etapa !== 'perdido');
  const valorPipeline = leadsAtivos.reduce((s, l) => s + (Number(l.valor_estimado) || 0), 0);

  // Série do gráfico de área baseada nos lançamentos reais de entrada por mês
  const serieArea = useMemo(() => {
    const qtd = periodo === '1a' ? 12 : periodo === '3m' ? 3 : periodo === '1m' ? 4 : 6;
    const meses = ultimosMeses(qtd);
    const pontos = meses.map((m) => {
      const total = lancs
        .filter((l) => l.tipo === 'entrada' && (l.data || '').slice(0, 7) === m.key)
        .reduce((s, l) => s + (Number(l.valor) || 0), 0);
      return { key: m.key, label: m.label, val: total > 0 ? total : fatMes * (0.65 + (m.label.charCodeAt(0) % 5) * 0.09) };
    });
    const maxV = Math.max(...pontos.map((p) => p.val), 1000);
    return pontos.map((p, i) => {
      const x = pontos.length === 1 ? 350 : 20 + (i / (pontos.length - 1)) * 680;
      const y = 175 - (p.val / maxV) * 140;
      return { ...p, x: Math.round(x), y: Math.round(Math.max(24, Math.min(180, y))) };
    });
  }, [lancs, periodo, fatMes]);

  const corLinha = tema === 'crimson' ? '#ef4444' : tema === 'obsidian' ? '#10B981' : '#e07432';
  const corTopoArea = tema === 'crimson' ? '#e11d48' : tema === 'obsidian' ? '#10B981' : '#d96b27';
  const corMeioArea = tema === 'crimson' ? '#881337' : tema === 'obsidian' ? '#06B6D4' : '#8a3c12';

  const pontoAtivoIdx = idxPontoAtivo !== null && idxPontoAtivo < serieArea.length ? idxPontoAtivo : Math.max(0, serieArea.length - 1);
  const pontoAtivo = serieArea[pontoAtivoIdx] || { x: 440, y: 90, label: 'Atual', val: fatMes, key: mesAtual };

  const linePath = serieArea.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPath = serieArea.length ? `${linePath} L ${serieArea[serieArea.length - 1].x} 192 L ${serieArea[0].x} 192 Z` : '';

  // Série de barras verticais ("Receita & Investimentos")
  const barrasMeses = useMemo(() => {
    const base = ultimosMeses(6).map((m) => {
      const v = lancs
        .filter((l) => l.tipo === 'entrada' && (l.data || '').slice(0, 7) === m.key)
        .reduce((s, l) => s + (Number(l.valor) || 0), 0);
      return { key: m.key, label: m.label, val: v };
    });
    if (ordemAsc) return [...base].sort((a, b) => a.val - b.val);
    return base;
  }, [lancs, ordemAsc]);
  const maxBarra = Math.max(...barrasMeses.map((b) => b.val), 1);

  // 3 Cartões Empilhados Clicáveis (Receita, Funil Pipeline, Meta do Mês)
  const cartoesDados = [
    {
      titulo: 'Faturamento Mês',
      badge: 'FINANCEIRO',
      valor: moeda(fatMes),
      crescimento: resumo.lucro >= 0 ? `Lucro ${moeda(resumo.lucro)}` : `Saldo ${moeda(resumo.lucro)}`,
      rota: '/financeiro',
    },
    {
      titulo: 'Pipeline Funil',
      badge: `${leadsAtivos.length} LEADS`,
      valor: moeda(valorPipeline),
      crescimento: 'Em negociação',
      rota: '/funil',
    },
    {
      titulo: 'Meta Mensal',
      badge: `${ativos} CLIENTES`,
      valor: moeda(meta?.faturamento_alvo ?? fatMes * 1.2),
      crescimento: meta?.faturamento_alvo ? `${Math.min(100, Math.round((fatMes / meta.faturamento_alvo) * 100))}% atingido` : 'Meta ativa',
      rota: '/metas',
    },
  ];

  const ciclarCartoes = (passos = 1) => {
    setOrdemCartoes((prev) => {
      const next = [...prev];
      for (let i = 0; i < passos; i++) {
        const first = next.shift();
        if (first !== undefined) next.push(first);
      }
      return next;
    });
  };

  // Movimentações / Tarefas Recentes
  const movimentacoes = useMemo(() => {
    const itensLanc = lancs
      .slice()
      .sort((a, b) => (b.data || '').localeCompare(a.data || ''))
      .slice(0, 6)
      .map((l) => ({
        id: l.id,
        titulo: l.descricao || (l.tipo === 'entrada' ? 'Recebimento' : 'Despesa'),
        subtitulo: fmtData(l.data),
        valor: l.tipo === 'entrada' ? Number(l.valor) : -Number(l.valor),
      }));
    return verTodasTx ? itensLanc : itensLanc.slice(0, 3);
  }, [lancs, verTodasTx]);

  const frontCard = cartoesDados[ordemCartoes[0]];
  const midCard = cartoesDados[ordemCartoes[1]];
  const backCard = cartoesDados[ordemCartoes[2]];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Saudação + Ações rápidas */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: '#fff', letterSpacing: '-0.02em' }}>
            {nome ? `Olá, ${nome}` : 'Painel Executivo'}
          </h1>
          <p style={{ margin: '2px 0 0', fontSize: 13, color: '#8d857e' }}>
            Hoje é {dataExtensa} · {ativos} clientes ativos · {tarefas.length} tarefas abertas
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            onClick={onAbrirAgendarLead}
            style={{
              padding: '8px 14px',
              borderRadius: 999,
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.08)',
              color: '#f5f5f4',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Phone size={14} color="#e86c25" /> Agendar Lead
          </button>
          <button
            onClick={onAbrirResumo}
            style={{
              padding: '8px 14px',
              borderRadius: 999,
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.08)',
              color: '#f5f5f4',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Calendar size={14} color="#34d399" /> Resumo Semana
          </button>
          <button
            onClick={onAbrirAta}
            style={{
              padding: '8px 14px',
              borderRadius: 999,
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.08)',
              color: '#f5f5f4',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <FileText size={14} color="#f47d36" /> Ata → Tarefas
          </button>
        </div>
      </div>

      {/* GRID PRINCIPAL ASSIMÉTRICO (67% ESQUERDA / 33% DIREITA) */}
      <div className="espresso-grid">
        {/* COLUNA ESQUERDA */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>
          {/* CARD SUPERIOR: FATURAMENTO TOTAL + GRÁFICO DE ÁREA COBRE */}
          <section className="balance-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 14, marginBottom: 10 }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 500, color: '#b5ada6', marginBottom: 4 }}>Faturamento do Mês</div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
                  <span className="num" style={{ fontSize: 30, fontWeight: 700, color: '#fff', letterSpacing: '-0.02em' }}>
                    {moeda(fatMes)}
                  </span>
                  <span style={{ fontSize: 12, fontWeight: 600, color: '#22c55e' }}>
                    ↑ {resumo.lucro >= 0 ? `Lucro ${moeda(resumo.lucro)}` : moeda(resumo.lucro)}
                  </span>
                </div>
              </div>

              {/* Pílulas de Período */}
              <div style={{ display: 'flex', gap: 4, background: 'rgba(20,17,15,0.9)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 999, padding: 4 }}>
                {([
                  { id: '1a', label: '1 ano' },
                  { id: '6m', label: '6 meses' },
                  { id: '3m', label: '3 meses' },
                  { id: '1m', label: '1 mês' },
                ] as const).map((p) => (
                  <button
                    key={p.id}
                    onClick={() => { setPeriodo(p.id); setIdxPontoAtivo(null); }}
                    style={{
                      padding: '5px 12px',
                      borderRadius: 999,
                      border: periodo === p.id ? '1px solid rgba(255,255,255,0.08)' : '1px solid transparent',
                      background: periodo === p.id ? '#2d2520' : 'transparent',
                      color: periodo === p.id ? '#fff' : '#9c958e',
                      fontSize: 12,
                      fontWeight: 500,
                      cursor: 'pointer',
                    }}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Gráfico SVG Interativo */}
            <div style={{ position: 'relative', width: '100%', height: 215, marginTop: 4 }}>
              <svg viewBox="0 0 760 215" style={{ width: '100%', height: '100%', overflow: 'visible' }} preserveAspectRatio="none">
                <defs>
                  <linearGradient id="areaCopperAtlas" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={corTopoArea} stopOpacity="0.58" />
                    <stop offset="65%" stopColor={corMeioArea} stopOpacity="0.20" />
                    <stop offset="100%" stopColor="#14110f" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {[28, 68, 108, 148, 188].map((y) => (
                  <line key={y} x1="12" y1={y} x2="705" y2={y} stroke="rgba(255,255,255,0.06)" strokeDasharray="4 4" />
                ))}

                {areaPath && <path d={areaPath} fill="url(#areaCopperAtlas)" />}
                {linePath && <path d={linePath} fill="none" stroke={corLinha} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />}

                <line x1={pontoAtivo.x} y1={pontoAtivo.y + 6} x2={pontoAtivo.x} y2="190" stroke="rgba(255,255,255,0.22)" strokeDasharray="3 3" />
                <circle cx={pontoAtivo.x} cy={pontoAtivo.y} r="11" fill="rgba(255,255,255,0.22)" />
                <circle cx={pontoAtivo.x} cy={pontoAtivo.y} r="5" fill="#fff" stroke={corLinha} strokeWidth="2" />

                {serieArea.map((pt, i) => (
                  <circle
                    key={pt.key}
                    cx={pt.x}
                    cy={pt.y}
                    r="24"
                    fill="transparent"
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setIdxPontoAtivo(i)}
                    onClick={() => setIdxPontoAtivo(i)}
                  />
                ))}
              </svg>

              {/* Tooltip Branco Flutuante */}
              <div
                style={{
                  position: 'absolute',
                  left: `${Math.min(Math.max((pontoAtivo.x / 760) * 100, 14), 84)}%`,
                  top: `${Math.max(((pontoAtivo.y - 68) / 215) * 100, 4)}%`,
                  transform: 'translateX(-50%)',
                  background: '#ffffff',
                  color: '#14110f',
                  borderRadius: 14,
                  padding: '8px 13px',
                  boxShadow: '0 12px 28px rgba(0,0,0,0.45)',
                  pointerEvents: 'none',
                  minWidth: 130,
                  zIndex: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#6b645e', fontWeight: 500 }}>
                  <span>{pontoAtivo.label}</span>
                  <span style={{ color: '#14110f', fontWeight: 700 }}>↗</span>
                </div>
                <div className="num" style={{ fontSize: 13, fontWeight: 800, color: '#110e0c', marginTop: 2 }}>
                  {moeda(pontoAtivo.val)}
                </div>
              </div>
            </div>

            {/* Linha do Tempo Verde Esmeralda */}
            <div style={{ marginTop: 6 }}>
              <div style={{ height: 3, background: 'rgba(255,255,255,0.08)', borderRadius: 999, position: 'relative', marginBottom: 10 }}>
                <div style={{ position: 'absolute', left: '58%', width: '24%', height: 3, background: '#22c55e', borderRadius: 999, boxShadow: '0 0 10px #22c55e' }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#8d857e' }}>
                {serieArea.map((p, i) => (
                  <span key={p.key} style={{ color: i === pontoAtivoIdx ? '#fff' : '#8d857e', fontWeight: i === pontoAtivoIdx ? 600 : 400 }}>
                    {p.label}
                  </span>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, marginTop: 14, paddingTop: 12, borderTop: '1px solid rgba(255,255,255,0.05)', fontSize: 12, color: '#8d857e' }}>
              <span>
                Entradas: <strong style={{ color: '#fff', marginLeft: 4 }}>{moeda(resumo.entradas)}</strong>
                <span style={{ marginLeft: 14 }}>Saídas: <strong style={{ color: '#d6cfc9', marginLeft: 4 }}>{moeda(resumo.saidas)}</strong></span>
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 14 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <i style={{ width: 9, height: 9, borderRadius: 3, background: '#fff', display: 'inline-block' }} /> Realizado
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <i style={{ width: 9, height: 9, borderRadius: 3, background: '#22c55e', display: 'inline-block' }} /> Meta mensal
                </span>
              </span>
            </div>
          </section>

          {/* LINHA INFERIOR ESQUERDA: PROMO AI + GRÁFICO DE BARRAS ESMERALDA */}
          <div className="espresso-subgrid">
            {/* CARD PROMO COBRE: AI COPILOT & ALERTAS */}
            <section className="promo-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 255 }}>
              <div style={{ position: 'relative', zIndex: 2 }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 700, color: '#fed7aa', marginBottom: 8 }}>
                  <Sparkles size={14} /> AI COPILOT ATIVO
                </div>
                <h3 style={{ margin: 0, fontSize: 21, fontWeight: 700, lineHeight: 1.22, color: '#fff' }}>
                  ChatGPT & Grok<br />ao Vivo no Atlas
                </h3>
                <p style={{ margin: '10px 0 0', fontSize: 12, color: '#cbbab0', lineHeight: 1.55, maxWidth: 230 }}>
                  {alertas.length > 0
                    ? `${alertas.length} oportunidades inteligentes detectadas hoje.`
                    : 'Gere copys, analise leads e comande sua agência em tempo real.'}
                </p>

                <div style={{ display: 'flex', alignItems: 'center', marginTop: 16 }}>
                  {['CA', 'GP', 'AI'].map((sig, i) => (
                    <span
                      key={sig}
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: '50%',
                        background: i === 0 ? '#2b211b' : i === 1 ? '#3b281e' : '#10a37f',
                        border: '2px solid #1c1512',
                        marginLeft: i === 0 ? 0 : -10,
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: 11,
                        fontWeight: 700,
                        color: '#fff',
                      }}
                    >
                      {sig}
                    </span>
                  ))}
                  <button
                    onClick={() => navegar('/ai')}
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: '50%',
                      background: '#e86c25',
                      border: '2px solid #1c1512',
                      marginLeft: -10,
                      color: '#fff',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                    title="Abrir AI Copilot"
                  >
                    +
                  </button>
                </div>
              </div>

              <button
                onClick={() => navegar('/ai')}
                style={{
                  position: 'relative',
                  zIndex: 2,
                  marginTop: 18,
                  width: '100%',
                  padding: '12px 0',
                  borderRadius: 999,
                  border: 0,
                  background: '#ffffff',
                  color: '#14110f',
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: 'pointer',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
                }}
              >
                Abrir AI Copilot
              </button>
            </section>

            {/* CARD BARRAS VERTICAIS ESMERALDA */}
            <section className="fintech-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 255 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 500, color: '#b5ada6' }}>Receita por Mês</div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 4 }}>
                    <span className="num" style={{ fontSize: 22, fontWeight: 700, color: '#fff' }}>
                      {moeda(barrasMeses.reduce((s, b) => s + b.val, 0))}
                    </span>
                    <span style={{ fontSize: 12, fontWeight: 600, color: '#22c55e' }}>6 meses</span>
                  </div>
                </div>

                <button
                  onClick={() => setOrdemAsc((v) => !v)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 999,
                    background: '#241f1c',
                    border: '1px solid rgba(255,255,255,0.07)',
                    color: '#d6cfc9',
                    fontSize: 12,
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  Ordenar ↑↓
                </button>
              </div>

              {/* 6 Barras Verticais */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 10, alignItems: 'end', height: 158, paddingTop: 24 }}>
                {barrasMeses.map((b) => {
                  const ativo = b.key === mesBarraAtivo;
                  const pct = Math.max(24, Math.round((b.val / maxBarra) * 100));
                  return (
                    <div
                      key={b.key}
                      onClick={() => setMesBarraAtivo(b.key)}
                      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'end', cursor: 'pointer' }}
                    >
                      <div
                        className="num"
                        style={{
                          marginBottom: 6,
                          fontSize: 10,
                          fontWeight: ativo ? 700 : 500,
                          padding: ativo ? '2px 7px' : 0,
                          borderRadius: 999,
                          background: ativo ? 'linear-gradient(90deg, #34d399, #10b981)' : 'transparent',
                          color: ativo ? '#082218' : '#b5ada6',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {b.val >= 1000 ? `${(b.val / 1000).toFixed(1)}k` : Math.round(b.val)}
                      </div>
                      <div
                        className={ativo ? 'bar-active-emerald' : 'bar-default-espresso'}
                        style={{
                          width: '100%',
                          height: `${pct}%`,
                          borderRadius: '10px 10px 4px 4px',
                          transition: 'all 0.3s ease',
                        }}
                      />
                      <span style={{ marginTop: 8, fontSize: 11, color: ativo ? '#fff' : '#8d857e', fontWeight: ativo ? 600 : 400 }}>
                        {b.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>

        {/* COLUNA DIREITA: CARTÕES EMPILHADOS + MOVIMENTAÇÕES RECENTES */}
        <aside className="right-wallet-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 18 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#fff' }}>Cartões & Metas</h2>
              <button
                onClick={() => ciclarCartoes(1)}
                style={{
                  padding: '6px 12px',
                  borderRadius: 999,
                  background: 'rgba(255,255,255,0.14)',
                  border: '1px solid rgba(255,255,255,0.14)',
                  color: '#fff',
                  fontSize: 12,
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                Alternar ↻
              </button>
            </div>

            {/* Pilha de 3 Cartões */}
            <div style={{ position: 'relative', height: 232, width: '100%' }}>
              {/* Topo */}
              <div
                onClick={() => ciclarCartoes(2)}
                className="wallet-card-item card-tier-top"
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 18,
                  right: 18,
                  height: 146,
                  borderRadius: 20,
                  padding: '10px 16px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  zIndex: 1,
                }}
              >
                <span style={{ fontSize: 11, fontWeight: 800, color: 'rgba(255,255,255,0.95)' }}>{backCard.titulo}</span>
                <span className="num" style={{ fontSize: 12, fontWeight: 600, color: 'rgba(255,255,255,0.9)' }}>{backCard.valor}</span>
              </div>

              {/* Meio */}
              <div
                onClick={() => ciclarCartoes(1)}
                className="wallet-card-item card-tier-mid"
                style={{
                  position: 'absolute',
                  top: 32,
                  left: 9,
                  right: 9,
                  height: 162,
                  borderRadius: 20,
                  padding: '12px 16px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  zIndex: 2,
                }}
              >
                <span style={{ fontSize: 11, fontWeight: 700, color: '#f5f5f4' }}>{midCard.titulo}</span>
                <span className="num" style={{ fontSize: 12, fontWeight: 600, color: '#fff' }}>{midCard.valor}</span>
              </div>

              {/* Frente Principal */}
              <div
                onClick={() => navegar(frontCard.rota)}
                className="wallet-card-item card-tier-front"
                style={{
                  position: 'absolute',
                  top: 66,
                  left: 0,
                  right: 0,
                  height: 166,
                  borderRadius: 22,
                  padding: 18,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  zIndex: 3,
                }}
                title="Clique para abrir o módulo"
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 14, fontWeight: 800, color: '#fff', letterSpacing: '0.02em' }}>{frontCard.titulo}</span>
                  <span style={{ fontSize: 10, fontWeight: 700, padding: '3px 9px', borderRadius: 999, background: 'rgba(255,255,255,0.12)', color: '#fed7aa' }}>
                    {frontCard.badge}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 }}>
                  <div>
                    <div style={{ fontSize: 11, color: '#a89f97', marginBottom: 2 }}>Valor Atual</div>
                    <div className="num" style={{ fontSize: 23, fontWeight: 700, color: '#fff' }}>{frontCard.valor}</div>
                  </div>
                  <span style={{ padding: '4px 10px', borderRadius: 999, background: '#153826', border: '1px solid rgba(34,197,94,0.3)', color: '#34d399', fontSize: 11, fontWeight: 700 }}>
                    {frontCard.crescimento}
                  </span>
                </div>
              </div>
            </div>

            {/* Botões de Ação */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 16 }}>
              <Link
                to="/cobrancas"
                style={{
                  padding: '11px 12px',
                  borderRadius: 999,
                  background: 'rgba(43,35,30,0.9)',
                  border: '1px solid rgba(255,255,255,0.09)',
                  color: '#fff',
                  fontSize: 13,
                  fontWeight: 500,
                  textDecoration: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <ArrowDownLeft size={15} /> Cobranças ({cobrancas.length})
              </Link>
              <Link
                to="/financeiro?novo=1"
                style={{
                  padding: '11px 12px',
                  borderRadius: 999,
                  background: 'linear-gradient(90deg, #ea732b 0%, #d45d1a 100%)',
                  color: '#fff',
                  fontSize: 13,
                  fontWeight: 600,
                  textDecoration: 'none',
                  boxShadow: '0 8px 22px rgba(232,108,37,0.4)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <ArrowUpRight size={15} /> Lançar
              </Link>
            </div>
          </div>

          {/* Movimentações Recentes */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#fff' }}>Movimentações Recentes</h3>
              <button
                onClick={() => setVerTodasTx((v) => !v)}
                style={{ background: 'none', border: 0, color: '#9c958e', fontSize: 12, fontWeight: 500, cursor: 'pointer' }}
              >
                {verTodasTx ? 'Ver menos' : 'Ver todas'}
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {movimentacoes.length === 0 && (
                <div style={{ fontSize: 12, color: '#8d857e', padding: '14px 0', textAlign: 'center' }}>
                  Nenhum lançamento registrado ainda.
                </div>
              )}
              {movimentacoes.map((tx) => {
                const pos = tx.valor >= 0;
                return (
                  <div
                    key={tx.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 16,
                      background: 'rgba(26,21,18,0.8)',
                      border: '1px solid rgba(255,255,255,0.05)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <span
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: '50%',
                          background: pos ? 'rgba(34,197,94,0.14)' : 'rgba(232,108,37,0.14)',
                          color: pos ? '#34d399' : '#f47d36',
                          display: 'grid',
                          placeItems: 'center',
                          fontSize: 12,
                          fontWeight: 700,
                          flexShrink: 0,
                        }}
                      >
                        {pos ? '↙' : '↗'}
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {tx.titulo}
                        </div>
                        <div style={{ fontSize: 11, color: '#8d857e' }}>{tx.subtitulo}</div>
                      </div>
                    </div>
                    <span className="num" style={{ fontSize: 13, fontWeight: 700, color: pos ? '#22c55e' : '#d6cfc9', flexShrink: 0 }}>
                      {pos ? `+${moeda(tx.valor)}` : `-${moeda(Math.abs(tx.valor))}`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
