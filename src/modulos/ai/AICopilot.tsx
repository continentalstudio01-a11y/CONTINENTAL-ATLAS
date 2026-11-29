import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Bot,
  Send,
  Trash2,
  Settings,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Zap,
  MessageSquare,
  Clock,
  ChevronDown,
  Sparkles,
  Copy,
  RefreshCw,
  StopCircle,
} from 'lucide-react';
import { Botao, Modal } from '../../componentes/ui';
import {
  type ProvedorAI,
  type ConfigAI,
  type MensagemChat,
  type HistoricoAI,
  MODELOS_OPENAI,
  MODELOS_GROK,
  salvarConfigAI,
  carregarConfigsAI,
  perguntarAI,
  perguntarAIStream,
  salvarHistoricoAI,
  carregarHistoricoAI,
} from '../../lib/ai';

// ─── Ícones dos provedores ────────────────────────────────────────────────
function IconeProvedor({ provedor, size = 20 }: { provedor: ProvedorAI; size?: number }) {
  if (provedor === 'openai') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
        <path d="M22.282 9.821a5.985 5.985 0 0 0-.516-4.91 6.046 6.046 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a5.985 5.985 0 0 0-3.998 2.9 6.046 6.046 0 0 0 .743 7.097 5.98 5.98 0 0 0 .51 4.911 6.051 6.051 0 0 0 6.515 2.9A5.985 5.985 0 0 0 13.26 24a6.056 6.056 0 0 0 5.772-4.206 5.99 5.99 0 0 0 3.997-2.9 6.056 6.056 0 0 0-.747-7.073zM13.26 22.43a4.476 4.476 0 0 1-2.876-1.04l.141-.081 4.779-2.758a.795.795 0 0 0 .392-.681v-6.737l2.02 1.168a.071.071 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494zM3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085 4.783 2.759a.771.771 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.032.065L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646zM2.34 7.896a4.485 4.485 0 0 1 2.366-1.973V11.6a.766.766 0 0 0 .388.676l5.815 3.355-2.02 1.168a.076.076 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 7.872zm16.597 3.855l-5.843-3.372L15.115 7.2a.076.076 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.79.79 0 0 0-.403-.667zm2.01-3.023l-.141-.085-4.774-2.782a.776.776 0 0 0-.785 0L9.409 9.23V6.897a.066.066 0 0 1 .028-.061l4.83-2.787a4.5 4.5 0 0 1 6.68 4.66zm-12.64 4.135l-2.02-1.164a.08.08 0 0 1-.038-.057V6.075a4.5 4.5 0 0 1 7.375-3.453l-.142.08L8.704 5.46a.795.795 0 0 0-.393.681zm1.097-2.365l2.602-1.5 2.607 1.5v2.999l-2.597 1.5-2.607-1.5z" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M13.004 7.699l5.267 8.618H21l-5.337-8.618zM3 16.317l7.997-13.1h2.734L5.73 16.317zm7.997 0l2.734-4.473 2.735 4.473H14l-2.734-4.473L8.533 16.317z" />
    </svg>
  );
}

// ─── Config de um provedor ────────────────────────────────────────────────
function PainelConfigProvedor({
  provedor,
  nomeProvedor,
  cor,
  configs,
  aoSalvar,
}: {
  provedor: ProvedorAI;
  nomeProvedor: string;
  cor: string;
  configs: ConfigAI[];
  aoSalvar: () => void;
}) {
  const cfg = configs.find((c) => c.provedor === provedor);
  const [chave, setChave] = useState(cfg?.chave_api || '');
  const [modelo, setModelo] = useState(
    cfg?.modelo || (provedor === 'openai' ? 'gpt-4o-mini' : 'grok-3-mini')
  );
  const [ativo, setAtivo] = useState(cfg?.ativo ?? true);
  const [mostrarChave, setMostrarChave] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [status, setStatus] = useState<'idle' | 'ok' | 'erro'>('idle');
  const [msgErro, setMsgErro] = useState('');
  const modelos = provedor === 'openai' ? MODELOS_OPENAI : MODELOS_GROK;

  const salvar = async () => {
    if (!chave.trim()) return;
    setSalvando(true);
    setStatus('idle');
    try {
      await salvarConfigAI({ provedor, chave_api: chave.trim(), modelo, ativo });
      setStatus('ok');
      aoSalvar();
      setTimeout(() => setStatus('idle'), 3000);
    } catch (e) {
      setStatus('erro');
      setMsgErro(e instanceof Error ? e.message : 'Erro ao salvar');
    } finally {
      setSalvando(false);
    }
  };

  const testar = async () => {
    if (!chave.trim()) return;
    setSalvando(true);
    setStatus('idle');
    setMsgErro('');
    try {
      const r = await perguntarAI(
        'Diga apenas: "Conexão OK!"',
        [],
        { provedor, chave_api: chave.trim(), modelo, ativo },
        'Responda APENAS com as palavras: Conexão OK!'
      );
      if (r.texto) { setStatus('ok'); setTimeout(() => setStatus('idle'), 4000); }
    } catch (e) {
      setStatus('erro');
      setMsgErro(e instanceof Error ? e.message : 'Falha na conexão');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div style={{ background: 'var(--vidro)', border: `2px solid ${cfg?.ativo && cfg?.chave_api ? cor : 'var(--borda)'}`, borderRadius: 16, padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 16, transition: 'border-color 0.3s' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ width: 42, height: 42, borderRadius: 12, background: `${cor}20`, color: cor, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <IconeProvedor provedor={provedor} size={22} />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 15 }}>{nomeProvedor}</div>
          <div style={{ fontSize: 12, color: 'var(--texto-secundario)' }}>{provedor === 'openai' ? 'platform.openai.com' : 'console.x.ai'}</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {cfg?.chave_api && (
            <span style={{ fontSize: 11, padding: '3px 10px', borderRadius: 20, background: ativo ? '#22c55e20' : '#94a3b820', color: ativo ? '#22c55e' : 'var(--texto-secundario)', fontWeight: 600 }}>
              {ativo ? '● Ativo' : '○ Inativo'}
            </span>
          )}
          {status === 'ok' && <CheckCircle2 size={18} color="#22c55e" />}
          {status === 'erro' && <span title={msgErro}><AlertCircle size={18} color="#ef4444" /></span>}
        </div>
      </div>

      <div>
        <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--texto-secundario)', display: 'block', marginBottom: 6 }}>Chave API</label>
        <div style={{ position: 'relative' }}>
          <input
            type={mostrarChave ? 'text' : 'password'}
            value={chave}
            onChange={(e) => setChave(e.target.value)}
            placeholder={provedor === 'openai' ? 'sk-proj-...' : 'xai-...'}
            style={{ width: '100%', padding: '10px 44px 10px 14px', borderRadius: 10, border: '1.5px solid var(--borda)', background: 'var(--fundo)', color: 'var(--texto)', fontSize: 14, fontFamily: 'monospace', boxSizing: 'border-box' }}
          />
          <button onClick={() => setMostrarChave(!mostrarChave)} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--texto-secundario)', display: 'flex' }}>
            {mostrarChave ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        <p style={{ fontSize: 11, color: 'var(--texto-secundario)', marginTop: 4 }}>🔒 Chave salva com segurança no Supabase</p>
      </div>

      <div>
        <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--texto-secundario)', display: 'block', marginBottom: 6 }}>Modelo</label>
        <div style={{ position: 'relative' }}>
          <select value={modelo} onChange={(e) => setModelo(e.target.value)} style={{ width: '100%', padding: '10px 36px 10px 14px', borderRadius: 10, border: '1.5px solid var(--borda)', background: 'var(--fundo)', color: 'var(--texto)', fontSize: 14, appearance: 'none', cursor: 'pointer' }}>
            {modelos.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
          </select>
          <ChevronDown size={16} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', color: 'var(--texto-secundario)' }} />
        </div>
      </div>

      <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
        <input type="checkbox" checked={ativo} onChange={(e) => setAtivo(e.target.checked)} style={{ width: 18, height: 18, cursor: 'pointer', accentColor: cor }} />
        <span style={{ fontSize: 13 }}>Habilitar este provedor no sistema</span>
      </label>

      <div style={{ display: 'flex', gap: 10 }}>
        <Botao variante="primario" onClick={salvar} disabled={salvando || !chave.trim()} style={{ flex: 1 }}>
          {salvando ? <RefreshCw size={14} style={{ animation: 'spin 1s linear infinite' }} /> : null}
          Salvar Configuração
        </Botao>
        <Botao onClick={testar} disabled={salvando || !chave.trim()}>
          <Zap size={14} /> Testar
        </Botao>
      </div>

      {status === 'erro' && <div style={{ padding: '10px 14px', background: '#ef444420', borderRadius: 8, color: '#ef4444', fontSize: 13 }}>❌ {msgErro}</div>}
      {status === 'ok' && <div style={{ padding: '10px 14px', background: '#22c55e20', borderRadius: 8, color: '#22c55e', fontSize: 13 }}>✅ Configuração salva e conexão verificada!</div>}
    </div>
  );
}

// ─── Bolha de mensagem ────────────────────────────────────────────────────
function BolhaMensagem({
  msg,
  provedor,
  transmitindo = false,
}: {
  msg: MensagemChat;
  provedor?: ProvedorAI;
  transmitindo?: boolean;
}) {
  const [copiado, setCopiado] = useState(false);
  const copiar = () => {
    navigator.clipboard.writeText(msg.content);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  };
  const isUser = msg.role === 'user';
  const cor = provedor === 'grok' ? '#1a56db' : '#10a37f';

  return (
    <div style={{ display: 'flex', flexDirection: isUser ? 'row-reverse' : 'row', gap: 10, alignItems: 'flex-end' }}>
      <div style={{ width: 32, height: 32, borderRadius: '50%', background: isUser ? 'var(--marca)' : cor, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        {isUser ? <span style={{ fontSize: 14, fontWeight: 700 }}>V</span> : <IconeProvedor provedor={provedor || 'openai'} size={16} />}
      </div>
      <div style={{ maxWidth: '80%', padding: '12px 16px', borderRadius: isUser ? '18px 18px 4px 18px' : '18px 18px 18px 4px', background: isUser ? 'var(--marca)' : 'var(--vidro)', color: isUser ? '#fff' : 'var(--texto)', fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap', wordBreak: 'break-word', border: isUser ? 'none' : '1px solid var(--borda)', position: 'relative' }}>
        {msg.content}
        {/* Cursor piscando durante transmissão */}
        {transmitindo && (
          <span style={{ display: 'inline-block', width: 2, height: '1em', background: cor, marginLeft: 2, verticalAlign: 'text-bottom', animation: 'piscar 0.7s steps(1) infinite' }} />
        )}
        {!isUser && !transmitindo && msg.content && (
          <button onClick={copiar} style={{ position: 'absolute', top: 8, right: 8, background: 'none', border: 'none', cursor: 'pointer', color: copiado ? '#22c55e' : 'var(--texto-secundario)', opacity: 0.7, padding: 4 }} title="Copiar resposta">
            {copiado ? <CheckCircle2 size={13} /> : <Copy size={13} />}
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Prompts rápidos ──────────────────────────────────────────────────────
const PROMPTS_RAPIDOS = [
  { texto: 'Analise minha agência e dê dicas de crescimento', icone: '📈' },
  { texto: 'Crie um modelo de proposta comercial para redes sociais', icone: '📄' },
  { texto: 'Sugira estratégias para converter leads no funil', icone: '🎯' },
  { texto: 'Como precificar serviços de gestão de tráfego?', icone: '💰' },
  { texto: 'Crie um cronograma de conteúdo para Instagram', icone: '📱' },
  { texto: 'Dicas para melhorar retenção de clientes', icone: '🤝' },
];

// ─── Tela principal ───────────────────────────────────────────────────────
export function AICopilot() {
  const [aba, setAba] = useState<'chat' | 'historico' | 'config'>('chat');
  const [configs, setConfigs] = useState<ConfigAI[]>([]);
  const [provedorAtivo, setProvedorAtivo] = useState<ProvedorAI>('openai');
  const [mensagens, setMensagens] = useState<MensagemChat[]>([]);
  const [respostaAtual, setRespostaAtual] = useState('');
  const [transmitindo, setTransmitindo] = useState(false);
  const [pergunta, setPergunta] = useState('');
  const [historico, setHistorico] = useState<HistoricoAI[]>([]);
  const [historicoCarregado, setHistoricoCarregado] = useState(false);
  const [modalHistorico, setModalHistorico] = useState<HistoricoAI | null>(null);
  const fimRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => { carregarConfigsAI().then(setConfigs); }, []);

  useEffect(() => {
    fimRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [mensagens, respostaAtual]);

  useEffect(() => {
    if (aba === 'historico' && !historicoCarregado) {
      carregarHistoricoAI().then((h) => { setHistorico(h); setHistoricoCarregado(true); });
    }
  }, [aba, historicoCarregado]);

  const cfgAtiva = configs.find((c) => c.provedor === provedorAtivo && c.ativo && c.chave_api);
  const temConfig = !!cfgAtiva;
  const cor = provedorAtivo === 'grok' ? '#1a56db' : '#10a37f';
  const nomeProvedor = provedorAtivo === 'openai' ? 'ChatGPT' : 'Grok';

  const parar = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const enviar = useCallback(async (texto?: string) => {
    const q = (texto || pergunta).trim();
    if (!q || !cfgAtiva || transmitindo) return;

    const novaMensagem: MensagemChat = { role: 'user', content: q };
    const historicoPergunta = [...mensagens, novaMensagem];
    setMensagens(historicoPergunta);
    setPergunta('');
    setRespostaAtual('');
    setTransmitindo(true);

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    let textoFinal = '';

    try {
      textoFinal = await perguntarAIStream(
        q,
        mensagens,
        cfgAtiva,
        (chunk) => {
          setRespostaAtual((prev) => prev + chunk);
        },
        undefined,
        ctrl.signal
      );

      const msgAssistente: MensagemChat = { role: 'assistant', content: textoFinal };
      setMensagens([...historicoPergunta, msgAssistente]);

      // Salvar histórico no Supabase
      await salvarHistoricoAI({
        provedor: cfgAtiva.provedor,
        modelo: cfgAtiva.modelo,
        contexto: 'chat-geral',
        pergunta: q,
        resposta: textoFinal,
      });
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') {
        // Usuário cancelou — salva o que foi gerado até então
        if (textoFinal || respostaAtual) {
          const parcial = textoFinal || respostaAtual;
          setMensagens([...historicoPergunta, { role: 'assistant', content: parcial + '\n\n_(interrompido)_' }]);
        }
      } else {
        const msgErro: MensagemChat = { role: 'assistant', content: `❌ Erro: ${e instanceof Error ? e.message : 'Falha ao conectar'}` };
        setMensagens([...historicoPergunta, msgErro]);
      }
    } finally {
      setRespostaAtual('');
      setTransmitindo(false);
      abortRef.current = null;
    }
  }, [pergunta, cfgAtiva, transmitindo, mensagens, respostaAtual]);

  const provedoresDisponiveis = configs.filter((c) => c.ativo && c.chave_api);

  return (
    <div style={{ padding: '24px 20px', maxWidth: 900, margin: '0 auto' }}>
      {/* Cabeçalho */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
        <div style={{ width: 48, height: 48, borderRadius: 14, background: 'linear-gradient(135deg, #10a37f, #1a56db)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Bot size={26} color="#fff" />
        </div>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>AI Copilot</h1>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--texto-secundario)' }}>
            ChatGPT · Grok — Respostas ao vivo, palavra por palavra
          </p>
        </div>
        {transmitindo && (
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8, padding: '6px 14px', borderRadius: 20, background: `${cor}18`, border: `1.5px solid ${cor}40` }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: cor, animation: 'piscar 1s infinite' }} />
            <span style={{ fontSize: 12, fontWeight: 600, color: cor }}>Transmitindo ao vivo...</span>
          </div>
        )}
      </div>

      {/* Abas */}
      <div style={{ display: 'flex', gap: 4, background: 'var(--vidro)', borderRadius: 12, padding: 4, marginBottom: 20, border: '1px solid var(--borda)' }}>
        {([
          { id: 'chat' as const, label: 'Chat ao Vivo', icone: MessageSquare },
          { id: 'historico' as const, label: 'Histórico', icone: Clock },
          { id: 'config' as const, label: 'Configurações', icone: Settings },
        ]).map(({ id, label, icone: Icone }) => (
          <button key={id} onClick={() => setAba(id)} style={{ flex: 1, padding: '8px 0', borderRadius: 8, border: 'none', background: aba === id ? 'var(--marca)' : 'transparent', color: aba === id ? '#fff' : 'var(--texto-secundario)', cursor: 'pointer', fontWeight: 600, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, transition: 'all 0.2s' }}>
            <Icone size={15} /> {label}
          </button>
        ))}
      </div>

      {/* ─── CHAT ─────────────────────────────────────────────────── */}
      {aba === 'chat' && (
        <div>
          {!temConfig && (
            <div style={{ textAlign: 'center', padding: '48px 24px', background: 'var(--vidro)', borderRadius: 16, border: '2px dashed var(--borda)' }}>
              <Sparkles size={48} color="var(--marca)" style={{ opacity: 0.6, marginBottom: 16 }} />
              <h3 style={{ margin: '0 0 8px' }}>Configure sua AI para começar</h3>
              <p style={{ color: 'var(--texto-secundario)', marginBottom: 20, fontSize: 14 }}>
                Conecte o ChatGPT ou o Grok com suas chaves de API.<br />As chaves ficam salvas no Supabase com segurança.
              </p>
              <Botao variante="primario" onClick={() => setAba('config')}><Settings size={16} /> Ir para Configurações</Botao>
            </div>
          )}

          {temConfig && (
            <>
              {/* Seletor de provedor */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                <div style={{ display: 'flex', gap: 6 }}>
                  {(['openai', 'grok'] as ProvedorAI[]).map((p) => {
                    const disponivel = configs.some((c) => c.provedor === p && c.ativo && c.chave_api);
                    const c = p === 'openai' ? '#10a37f' : '#1a56db';
                    return (
                      <button key={p} onClick={() => disponivel && !transmitindo && setProvedorAtivo(p)} disabled={!disponivel || transmitindo} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '7px 16px', borderRadius: 10, border: `2px solid ${provedorAtivo === p ? c : 'var(--borda)'}`, background: provedorAtivo === p ? `${c}18` : 'var(--vidro)', color: provedorAtivo === p ? c : 'var(--texto-secundario)', cursor: disponivel && !transmitindo ? 'pointer' : 'not-allowed', fontWeight: 600, fontSize: 13, opacity: disponivel ? 1 : 0.4, transition: 'all 0.2s' }}>
                        <IconeProvedor provedor={p} size={16} />
                        {p === 'openai' ? 'ChatGPT' : 'Grok'}
                        {provedorAtivo === p && transmitindo && <span style={{ width: 6, height: 6, borderRadius: '50%', background: c, animation: 'piscar 0.7s infinite', marginLeft: 2 }} />}
                      </button>
                    );
                  })}
                </div>
                <div style={{ flex: 1 }} />
                {mensagens.length > 0 && !transmitindo && (
                  <Botao onClick={() => setMensagens([])} style={{ fontSize: 12 }}><Trash2 size={13} /> Limpar</Botao>
                )}
              </div>

              {/* Área de mensagens */}
              <div style={{ height: 440, overflowY: 'auto', padding: '16px 12px', background: 'var(--vidro)', borderRadius: 16, border: '1px solid var(--borda)', display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 16 }}>
                {mensagens.length === 0 && !transmitindo && (
                  <div style={{ textAlign: 'center', paddingTop: 20 }}>
                    <div style={{ width: 56, height: 56, borderRadius: '50%', background: `${cor}20`, color: cor, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>
                      <IconeProvedor provedor={provedorAtivo} size={28} />
                    </div>
                    <h3 style={{ margin: '0 0 6px', fontSize: 16 }}>{nomeProvedor} — Respostas ao vivo ⚡</h3>
                    <p style={{ fontSize: 13, color: 'var(--texto-secundario)', margin: '0 0 20px' }}>
                      Modelo: <strong>{cfgAtiva?.modelo}</strong> · As respostas aparecem palavra por palavra em tempo real
                    </p>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8, textAlign: 'left' }}>
                      {PROMPTS_RAPIDOS.map((pr) => (
                        <button key={pr.texto} onClick={() => enviar(pr.texto)} style={{ padding: '10px 14px', borderRadius: 10, border: '1.5px solid var(--borda)', background: 'var(--fundo)', color: 'var(--texto)', cursor: 'pointer', fontSize: 12, textAlign: 'left', lineHeight: 1.4 }}>
                          <span style={{ marginRight: 6 }}>{pr.icone}</span>{pr.texto}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Mensagens passadas */}
                {mensagens.map((msg, i) => (
                  <BolhaMensagem key={i} msg={msg} provedor={provedorAtivo} />
                ))}

                {/* Resposta sendo transmitida ao vivo */}
                {transmitindo && respostaAtual && (
                  <BolhaMensagem
                    msg={{ role: 'assistant', content: respostaAtual }}
                    provedor={provedorAtivo}
                    transmitindo={true}
                  />
                )}

                {/* Indicador inicial de conexão (antes de chegar o 1º chunk) */}
                {transmitindo && !respostaAtual && (
                  <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
                    <div style={{ width: 32, height: 32, borderRadius: '50%', background: cor, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <IconeProvedor provedor={provedorAtivo} size={16} />
                    </div>
                    <div style={{ padding: '14px 18px', background: 'var(--vidro)', border: '1px solid var(--borda)', borderRadius: '18px 18px 18px 4px', display: 'flex', gap: 5, alignItems: 'center' }}>
                      {[0, 1, 2].map((i) => (
                        <div key={i} style={{ width: 7, height: 7, borderRadius: '50%', background: cor, animation: `bounce 1.2s ${i * 0.2}s infinite`, opacity: 0.8 }} />
                      ))}
                    </div>
                  </div>
                )}

                <div ref={fimRef} />
              </div>

              {/* Input + botões */}
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
                <textarea
                  value={pergunta}
                  onChange={(e) => setPergunta(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); } }}
                  placeholder={`Pergunte para o ${nomeProvedor}... (Enter envia · Shift+Enter nova linha)`}
                  rows={2}
                  disabled={transmitindo}
                  style={{ flex: 1, padding: '12px 16px', borderRadius: 12, border: `1.5px solid ${transmitindo ? cor : 'var(--borda)'}`, background: 'var(--vidro)', color: 'var(--texto)', fontSize: 14, resize: 'none', fontFamily: 'inherit', lineHeight: 1.5, transition: 'border-color 0.3s' }}
                />
                {transmitindo ? (
                  <Botao onClick={parar} style={{ alignSelf: 'flex-end', padding: '12px 18px', background: '#ef4444', color: '#fff', border: 'none' }}>
                    <StopCircle size={18} />
                  </Botao>
                ) : (
                  <Botao variante="primario" onClick={() => enviar()} disabled={!pergunta.trim()} style={{ alignSelf: 'flex-end', padding: '12px 18px' }}>
                    <Send size={18} />
                  </Botao>
                )}
              </div>
              <p style={{ fontSize: 11, color: 'var(--texto-secundario)', marginTop: 8 }}>
                ⚡ Streaming ao vivo · Clique em <strong>■ Parar</strong> para interromper · Histórico salvo no Supabase
              </p>
            </>
          )}
        </div>
      )}

      {/* ─── HISTÓRICO ────────────────────────────────────────────── */}
      {aba === 'historico' && (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <h3 style={{ margin: 0 }}>Histórico de Conversas AI</h3>
            <Botao onClick={() => { setHistoricoCarregado(false); carregarHistoricoAI().then((h) => { setHistorico(h); setHistoricoCarregado(true); }); }} style={{ fontSize: 12 }}>
              <RefreshCw size={13} /> Atualizar
            </Botao>
          </div>
          {!historicoCarregado && <div style={{ textAlign: 'center', padding: 40, color: 'var(--texto-secundario)' }}>Carregando...</div>}
          {historicoCarregado && historico.length === 0 && <div style={{ textAlign: 'center', padding: 40, color: 'var(--texto-secundario)' }}>Nenhuma conversa registrada ainda.</div>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {historico.map((h, i) => (
              <div key={h.id || i} onClick={() => setModalHistorico(h)} style={{ padding: '14px 18px', background: 'var(--vidro)', borderRadius: 12, border: '1px solid var(--borda)', cursor: 'pointer', display: 'flex', gap: 14, alignItems: 'flex-start' }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: h.provedor === 'openai' ? '#10a37f20' : '#1a56db20', color: h.provedor === 'openai' ? '#10a37f' : '#1a56db', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <IconeProvedor provedor={h.provedor as ProvedorAI} size={18} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{h.pergunta}</div>
                  <div style={{ fontSize: 12, color: 'var(--texto-secundario)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{h.resposta}</div>
                </div>
                <div style={{ flexShrink: 0, textAlign: 'right' }}>
                  <div style={{ fontSize: 11, color: 'var(--texto-secundario)' }}>{h.criado_em ? new Date(h.criado_em).toLocaleDateString('pt-BR') : '—'}</div>
                  <div style={{ fontSize: 11, color: 'var(--texto-secundario)', marginTop: 2 }}>{h.modelo}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ─── CONFIG ───────────────────────────────────────────────── */}
      {aba === 'config' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div>
            <h3 style={{ margin: '0 0 6px' }}>Conectar Provedores AI</h3>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--texto-secundario)' }}>
              Obtenha chaves em:{' '}
              <a href="https://platform.openai.com/api-keys" target="_blank" rel="noreferrer" style={{ color: 'var(--marca)' }}>platform.openai.com</a> e{' '}
              <a href="https://console.x.ai" target="_blank" rel="noreferrer" style={{ color: 'var(--marca)' }}>console.x.ai</a>
            </p>
          </div>
          <PainelConfigProvedor provedor="openai" nomeProvedor="ChatGPT / OpenAI" cor="#10a37f" configs={configs} aoSalvar={() => carregarConfigsAI().then(setConfigs)} />
          <PainelConfigProvedor provedor="grok" nomeProvedor="Grok / xAI" cor="#1a56db" configs={configs} aoSalvar={() => carregarConfigsAI().then(setConfigs)} />
          <div style={{ padding: '16px 20px', background: 'rgba(74,120,176,0.08)', borderRadius: 12, border: '1px solid rgba(74,120,176,0.2)', fontSize: 13, lineHeight: 1.7, color: 'var(--texto-secundario)' }}>
            <strong style={{ color: 'var(--texto)', display: 'block', marginBottom: 6 }}>⚡ Streaming ao vivo ativado em ambos os provedores:</strong>
            <ul style={{ margin: 0, paddingLeft: 20 }}>
              <li>As respostas aparecem palavra por palavra em tempo real</li>
              <li>Clique em <strong>■ Parar</strong> para interromper a qualquer momento</li>
              <li>Todas as conversas são salvas automaticamente no Supabase</li>
              <li>Alterne entre ChatGPT e Grok sem perder o histórico</li>
            </ul>
          </div>
        </div>
      )}

      {/* Modal histórico */}
      <Modal titulo="Conversa AI" aberto={!!modalHistorico} aoFechar={() => setModalHistorico(null)}>
        {modalHistorico && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 12 }}>
              <span style={{ padding: '3px 10px', borderRadius: 20, background: 'var(--vidro)', border: '1px solid var(--borda)' }}>{modalHistorico.provedor === 'openai' ? '🤖 ChatGPT' : '⚡ Grok'}</span>
              <span style={{ padding: '3px 10px', borderRadius: 20, background: 'var(--vidro)', border: '1px solid var(--borda)' }}>{modalHistorico.modelo}</span>
              <span style={{ padding: '3px 10px', borderRadius: 20, background: 'var(--vidro)', border: '1px solid var(--borda)' }}>{modalHistorico.criado_em ? new Date(modalHistorico.criado_em).toLocaleString('pt-BR') : '—'}</span>
            </div>
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--texto-secundario)', marginBottom: 6 }}>SUA PERGUNTA</div>
              <div style={{ padding: '12px 16px', background: 'var(--vidro)', borderRadius: 10, fontSize: 14, lineHeight: 1.6 }}>{modalHistorico.pergunta}</div>
            </div>
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--texto-secundario)', marginBottom: 6 }}>RESPOSTA</div>
              <div style={{ padding: '12px 16px', background: 'var(--vidro)', borderRadius: 10, fontSize: 14, lineHeight: 1.6, maxHeight: 300, overflowY: 'auto', whiteSpace: 'pre-wrap' }}>{modalHistorico.resposta}</div>
            </div>
            <Botao variante="primario" onClick={() => { setPergunta(modalHistorico.pergunta); setAba('chat'); setModalHistorico(null); }}>
              <RefreshCw size={14} /> Repetir esta pergunta
            </Botao>
          </div>
        )}
      </Modal>

      {/* CSS */}
      <style>{`
        @keyframes bounce { 0%,80%,100%{transform:translateY(0);opacity:.6} 40%{transform:translateY(-6px);opacity:1} }
        @keyframes spin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
        @keyframes piscar { 0%,100%{opacity:1} 50%{opacity:0} }
      `}</style>
    </div>
  );
}
