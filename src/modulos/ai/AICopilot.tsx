import { useState, useEffect, useRef } from 'react';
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
  salvarHistoricoAI,
  carregarHistoricoAI,
} from '../../lib/ai';

// ─── Ícone dos provedores ─────────────────────────────────────────────────
function IconeProvedor({ provedor, size = 20 }: { provedor: ProvedorAI; size?: number }) {
  if (provedor === 'openai') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
        <path d="M22.282 9.821a5.985 5.985 0 0 0-.516-4.91 6.046 6.046 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a5.985 5.985 0 0 0-3.998 2.9 6.046 6.046 0 0 0 .743 7.097 5.98 5.98 0 0 0 .51 4.911 6.051 6.051 0 0 0 6.515 2.9A5.985 5.985 0 0 0 13.26 24a6.056 6.056 0 0 0 5.772-4.206 5.99 5.99 0 0 0 3.997-2.9 6.056 6.056 0 0 0-.747-7.073zM13.26 22.43a4.476 4.476 0 0 1-2.876-1.04l.141-.081 4.779-2.758a.795.795 0 0 0 .392-.681v-6.737l2.02 1.168a.071.071 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494zM3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085 4.783 2.759a.771.771 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.032.065L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646zM2.34 7.896a4.485 4.485 0 0 1 2.366-1.973V11.6a.766.766 0 0 0 .388.676l5.815 3.355-2.02 1.168a.076.076 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 7.872zm16.597 3.855l-5.843-3.372L15.115 7.2a.076.076 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.79.79 0 0 0-.403-.667zm2.01-3.023l-.141-.085-4.774-2.782a.776.776 0 0 0-.785 0L9.409 9.23V6.897a.066.066 0 0 1 .028-.061l4.83-2.787a4.5 4.5 0 0 1 6.68 4.66zm-12.64 4.135l-2.02-1.164a.08.08 0 0 1-.038-.057V6.075a4.5 4.5 0 0 1 7.375-3.453l-.142.08L8.704 5.46a.795.795 0 0 0-.393.681zm1.097-2.365l2.602-1.5 2.607 1.5v2.999l-2.597 1.5-2.607-1.5z" />
      </svg>
    );
  }
  // Grok / xAI
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M13.004 7.699l5.267 8.618H21l-5.337-8.618zM3 16.317l7.997-13.1h2.734L5.73 16.317zm7.997 0l2.734-4.473 2.735 4.473H14l-2.734-4.473L8.533 16.317z" />
    </svg>
  );
}

// ─── Configuração de um provedor ──────────────────────────────────────────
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
  const [modelo, setModelo] = useState(cfg?.modelo || (provedor === 'openai' ? 'gpt-4o-mini' : 'grok-3-mini'));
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
    try {
      const resultado = await perguntarAI(
        'Diga apenas: "Conexão OK!"',
        [],
        { provedor, chave_api: chave.trim(), modelo, ativo },
        'Responda apenas com as palavras "Conexão OK!"'
      );
      if (resultado.texto) {
        setStatus('ok');
        setTimeout(() => setStatus('idle'), 4000);
      }
    } catch (e) {
      setStatus('erro');
      setMsgErro(e instanceof Error ? e.message : 'Falha na conexão');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div
      style={{
        background: 'var(--vidro)',
        border: `2px solid ${cfg?.ativo && cfg?.chave_api ? cor : 'var(--borda)'}`,
        borderRadius: 16,
        padding: '20px 24px',
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
        transition: 'border-color 0.3s',
      }}
    >
      {/* Cabeçalho */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div
          style={{
            width: 42,
            height: 42,
            borderRadius: 12,
            background: `${cor}20`,
            color: cor,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <IconeProvedor provedor={provedor} size={22} />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 15 }}>{nomeProvedor}</div>
          <div style={{ fontSize: 12, color: 'var(--texto-secundario)' }}>
            {provedor === 'openai' ? 'platform.openai.com' : 'console.x.ai'}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {cfg?.chave_api && (
            <span
              style={{
                fontSize: 11,
                padding: '3px 10px',
                borderRadius: 20,
                background: ativo ? '#22c55e20' : '#94a3b820',
                color: ativo ? '#22c55e' : 'var(--texto-secundario)',
                fontWeight: 600,
              }}
            >
              {ativo ? '● Ativo' : '○ Inativo'}
            </span>
          )}
          {status === 'ok' && <CheckCircle2 size={18} color="#22c55e" />}
          {status === 'erro' && <span title={msgErro}><AlertCircle size={18} color="#ef4444" /></span>}
        </div>
      </div>

      {/* Chave API */}
      <div>
        <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--texto-secundario)', display: 'block', marginBottom: 6 }}>
          Chave API (API Key)
        </label>
        <div style={{ position: 'relative' }}>
          <input
            type={mostrarChave ? 'text' : 'password'}
            value={chave}
            onChange={(e) => setChave(e.target.value)}
            placeholder={provedor === 'openai' ? 'sk-proj-...' : 'xai-...'}
            style={{
              width: '100%',
              padding: '10px 44px 10px 14px',
              borderRadius: 10,
              border: '1.5px solid var(--borda)',
              background: 'var(--fundo)',
              color: 'var(--texto)',
              fontSize: 14,
              fontFamily: 'monospace',
              boxSizing: 'border-box',
            }}
          />
          <button
            onClick={() => setMostrarChave(!mostrarChave)}
            style={{
              position: 'absolute',
              right: 12,
              top: '50%',
              transform: 'translateY(-50%)',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--texto-secundario)',
              display: 'flex',
            }}
          >
            {mostrarChave ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        <p style={{ fontSize: 11, color: 'var(--texto-secundario)', marginTop: 4 }}>
          🔒 Chave salva com segurança no Supabase (criptografada em trânsito)
        </p>
      </div>

      {/* Modelo */}
      <div>
        <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--texto-secundario)', display: 'block', marginBottom: 6 }}>
          Modelo
        </label>
        <div style={{ position: 'relative' }}>
          <select
            value={modelo}
            onChange={(e) => setModelo(e.target.value)}
            style={{
              width: '100%',
              padding: '10px 36px 10px 14px',
              borderRadius: 10,
              border: '1.5px solid var(--borda)',
              background: 'var(--fundo)',
              color: 'var(--texto)',
              fontSize: 14,
              appearance: 'none',
              cursor: 'pointer',
            }}
          >
            {modelos.map((m) => (
              <option key={m.id} value={m.id}>{m.nome}</option>
            ))}
          </select>
          <ChevronDown size={16} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', color: 'var(--texto-secundario)' }} />
        </div>
      </div>

      {/* Ativo */}
      <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
        <input
          type="checkbox"
          checked={ativo}
          onChange={(e) => setAtivo(e.target.checked)}
          style={{ width: 18, height: 18, cursor: 'pointer', accentColor: cor }}
        />
        <span style={{ fontSize: 13 }}>Habilitar este provedor no sistema</span>
      </label>

      {/* Ações */}
      <div style={{ display: 'flex', gap: 10 }}>
        <Botao variante="primario" onClick={salvar} disabled={salvando || !chave.trim()} style={{ flex: 1 }}>
          {salvando ? <RefreshCw size={14} style={{ animation: 'spin 1s linear infinite' }} /> : null}
          Salvar Configuração
        </Botao>
        <Botao onClick={testar} disabled={salvando || !chave.trim()}>
          <Zap size={14} /> Testar
        </Botao>
      </div>

      {status === 'erro' && (
        <div style={{ padding: '10px 14px', background: '#ef444420', borderRadius: 8, color: '#ef4444', fontSize: 13 }}>
          ❌ {msgErro}
        </div>
      )}
      {status === 'ok' && (
        <div style={{ padding: '10px 14px', background: '#22c55e20', borderRadius: 8, color: '#22c55e', fontSize: 13 }}>
          ✅ Configuração salva e conexão verificada com sucesso!
        </div>
      )}
    </div>
  );
}

// ─── Bolha de mensagem ────────────────────────────────────────────────────
function BolhaMensagem({ msg, provedor }: { msg: MensagemChat; provedor?: ProvedorAI }) {
  const [copiado, setCopiado] = useState(false);
  const copiar = () => {
    navigator.clipboard.writeText(msg.content);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  };

  const isUser = msg.role === 'user';
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: isUser ? 'row-reverse' : 'row',
        gap: 10,
        alignItems: 'flex-end',
      }}
    >
      {/* Avatar */}
      <div
        style={{
          width: 32,
          height: 32,
          borderRadius: '50%',
          background: isUser ? 'var(--marca)' : (provedor === 'grok' ? '#1a1a2e' : '#10a37f'),
          color: '#fff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        {isUser ? (
          <span style={{ fontSize: 14, fontWeight: 700 }}>V</span>
        ) : (
          <IconeProvedor provedor={provedor || 'openai'} size={16} />
        )}
      </div>

      {/* Conteúdo */}
      <div
        style={{
          maxWidth: '80%',
          padding: '12px 16px',
          borderRadius: isUser ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
          background: isUser ? 'var(--marca)' : 'var(--vidro)',
          color: isUser ? '#fff' : 'var(--texto)',
          fontSize: 14,
          lineHeight: 1.6,
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
          border: isUser ? 'none' : '1px solid var(--borda)',
          position: 'relative',
        }}
      >
        {msg.content}
        {!isUser && (
          <button
            onClick={copiar}
            style={{
              position: 'absolute',
              top: 8,
              right: 8,
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: copiado ? '#22c55e' : 'var(--texto-secundario)',
              opacity: 0.7,
              padding: 4,
            }}
            title="Copiar resposta"
          >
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
  const [pergunta, setPergunta] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [historico, setHistorico] = useState<HistoricoAI[]>([]);
  const [historicoCarregado, setHistoricoCarregado] = useState(false);
  const [modalHistorico, setModalHistorico] = useState<HistoricoAI | null>(null);
  const fimRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    carregarConfigsAI().then(setConfigs);
  }, []);

  useEffect(() => {
    fimRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [mensagens, carregando]);

  useEffect(() => {
    if (aba === 'historico' && !historicoCarregado) {
      carregarHistoricoAI().then((h) => {
        setHistorico(h);
        setHistoricoCarregado(true);
      });
    }
  }, [aba, historicoCarregado]);

  const cfgAtiva = configs.find((c) => c.provedor === provedorAtivo && c.ativo && c.chave_api);
  const temConfig = !!cfgAtiva;

  const enviar = async (texto?: string) => {
    const q = (texto || pergunta).trim();
    if (!q || !cfgAtiva || carregando) return;

    const novaMensagem: MensagemChat = { role: 'user', content: q };
    const novaLista = [...mensagens, novaMensagem];
    setMensagens(novaLista);
    setPergunta('');
    setCarregando(true);

    try {
      const resposta = await perguntarAI(q, mensagens, cfgAtiva);
      const msgAssistente: MensagemChat = { role: 'assistant', content: resposta.texto };
      setMensagens([...novaLista, msgAssistente]);

      // Salvar no histórico Supabase
      await salvarHistoricoAI({
        provedor: cfgAtiva.provedor,
        modelo: cfgAtiva.modelo,
        contexto: 'chat-geral',
        pergunta: q,
        resposta: resposta.texto,
        tokens_usados: resposta.tokens_usados,
      });
    } catch (e) {
      const msgErro: MensagemChat = {
        role: 'assistant',
        content: `❌ Erro: ${e instanceof Error ? e.message : 'Falha ao conectar com a AI'}`,
      };
      setMensagens([...novaLista, msgErro]);
    } finally {
      setCarregando(false);
    }
  };

  const limparChat = () => setMensagens([]);

  const provedoresDisponiveis = configs.filter((c) => c.ativo && c.chave_api);
  const nomeProvedor = provedorAtivo === 'openai' ? 'ChatGPT' : 'Grok';
  const corProvedor = provedorAtivo === 'openai' ? '#10a37f' : '#1a56db';

  return (
    <div style={{ padding: '24px 20px', maxWidth: 900, margin: '0 auto' }}>
      {/* Cabeçalho */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: 14,
            background: 'linear-gradient(135deg, #10a37f, #1a56db)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Bot size={26} color="#fff" />
        </div>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>AI Copilot</h1>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--texto-secundario)' }}>
            ChatGPT · Grok — Assistente inteligente integrado ao Continental Atlas
          </p>
        </div>
      </div>

      {/* Abas */}
      <div
        style={{
          display: 'flex',
          gap: 4,
          background: 'var(--vidro)',
          borderRadius: 12,
          padding: 4,
          marginBottom: 20,
          border: '1px solid var(--borda)',
        }}
      >
        {([
          { id: 'chat', label: 'Chat', icone: MessageSquare },
          { id: 'historico', label: 'Histórico', icone: Clock },
          { id: 'config', label: 'Configurações', icone: Settings },
        ] as const).map(({ id, label, icone: Icone }) => (
          <button
            key={id}
            onClick={() => setAba(id)}
            style={{
              flex: 1,
              padding: '8px 0',
              borderRadius: 8,
              border: 'none',
              background: aba === id ? 'var(--marca)' : 'transparent',
              color: aba === id ? '#fff' : 'var(--texto-secundario)',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: 13,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              transition: 'all 0.2s',
            }}
          >
            <Icone size={15} /> {label}
          </button>
        ))}
      </div>

      {/* ─── ABA CHAT ─────────────────────────────────────────────── */}
      {aba === 'chat' && (
        <div>
          {/* Sem configuração */}
          {!temConfig && (
            <div
              style={{
                textAlign: 'center',
                padding: '48px 24px',
                background: 'var(--vidro)',
                borderRadius: 16,
                border: '2px dashed var(--borda)',
              }}
            >
              <Sparkles size={48} color="var(--marca)" style={{ opacity: 0.6, marginBottom: 16 }} />
              <h3 style={{ margin: '0 0 8px' }}>Configure sua AI para começar</h3>
              <p style={{ color: 'var(--texto-secundario)', marginBottom: 20, fontSize: 14 }}>
                Conecte o ChatGPT (OpenAI) e/ou o Grok (xAI) com suas chaves de API.
                <br />As chaves ficam salvas no Supabase com segurança.
              </p>
              <Botao variante="primario" onClick={() => setAba('config')}>
                <Settings size={16} /> Ir para Configurações
              </Botao>
            </div>
          )}

          {/* Chat ativo */}
          {temConfig && (
            <>
              {/* Seletor de provedor + ações */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                <div style={{ display: 'flex', gap: 6 }}>
                  {(['openai', 'grok'] as ProvedorAI[]).map((p) => {
                    const disponivel = configs.some((c) => c.provedor === p && c.ativo && c.chave_api);
                    const cor = p === 'openai' ? '#10a37f' : '#1a56db';
                    return (
                      <button
                        key={p}
                        onClick={() => disponivel && setProvedorAtivo(p)}
                        disabled={!disponivel}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 7,
                          padding: '7px 16px',
                          borderRadius: 10,
                          border: `2px solid ${provedorAtivo === p ? cor : 'var(--borda)'}`,
                          background: provedorAtivo === p ? `${cor}18` : 'var(--vidro)',
                          color: provedorAtivo === p ? cor : 'var(--texto-secundario)',
                          cursor: disponivel ? 'pointer' : 'not-allowed',
                          fontWeight: 600,
                          fontSize: 13,
                          opacity: disponivel ? 1 : 0.4,
                          transition: 'all 0.2s',
                        }}
                      >
                        <IconeProvedor provedor={p} size={16} />
                        {p === 'openai' ? 'ChatGPT' : 'Grok'}
                      </button>
                    );
                  })}
                </div>
                <div style={{ flex: 1 }} />
                {mensagens.length > 0 && (
                  <Botao onClick={limparChat} style={{ fontSize: 12 }}>
                    <Trash2 size={13} /> Limpar
                  </Botao>
                )}
              </div>

              {/* Área de mensagens */}
              <div
                style={{
                  height: 420,
                  overflowY: 'auto',
                  padding: '16px 12px',
                  background: 'var(--vidro)',
                  borderRadius: 16,
                  border: '1px solid var(--borda)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 16,
                  marginBottom: 16,
                }}
              >
                {/* Boas-vindas */}
                {mensagens.length === 0 && (
                  <div style={{ textAlign: 'center', paddingTop: 20 }}>
                    <div
                      style={{
                        width: 56,
                        height: 56,
                        borderRadius: '50%',
                        background: `${corProvedor}20`,
                        color: corProvedor,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        margin: '0 auto 12px',
                      }}
                    >
                      <IconeProvedor provedor={provedorAtivo} size={28} />
                    </div>
                    <h3 style={{ margin: '0 0 6px', fontSize: 16 }}>
                      {nomeProvedor} conectado ao Continental Atlas
                    </h3>
                    <p style={{ fontSize: 13, color: 'var(--texto-secundario)', margin: '0 0 20px' }}>
                      Modelo: <strong>{cfgAtiva?.modelo}</strong> · Pergunte qualquer coisa sobre sua agência
                    </p>
                    {/* Prompts rápidos */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                        gap: 8,
                        textAlign: 'left',
                      }}
                    >
                      {PROMPTS_RAPIDOS.map((pr) => (
                        <button
                          key={pr.texto}
                          onClick={() => enviar(pr.texto)}
                          style={{
                            padding: '10px 14px',
                            borderRadius: 10,
                            border: '1.5px solid var(--borda)',
                            background: 'var(--fundo)',
                            color: 'var(--texto)',
                            cursor: 'pointer',
                            fontSize: 12,
                            textAlign: 'left',
                            lineHeight: 1.4,
                            transition: 'border-color 0.2s',
                          }}
                        >
                          <span style={{ marginRight: 6 }}>{pr.icone}</span>
                          {pr.texto}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {mensagens.map((msg, i) => (
                  <BolhaMensagem key={i} msg={msg} provedor={provedorAtivo} />
                ))}

                {/* Indicador de digitação */}
                {carregando && (
                  <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
                    <div
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: '50%',
                        background: corProvedor,
                        color: '#fff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <IconeProvedor provedor={provedorAtivo} size={16} />
                    </div>
                    <div
                      style={{
                        padding: '14px 18px',
                        background: 'var(--vidro)',
                        border: '1px solid var(--borda)',
                        borderRadius: '18px 18px 18px 4px',
                        display: 'flex',
                        gap: 5,
                        alignItems: 'center',
                      }}
                    >
                      {[0, 1, 2].map((i) => (
                        <div
                          key={i}
                          style={{
                            width: 7,
                            height: 7,
                            borderRadius: '50%',
                            background: corProvedor,
                            animation: `bounce 1.2s ${i * 0.2}s infinite`,
                            opacity: 0.8,
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )}

                <div ref={fimRef} />
              </div>

              {/* Input */}
              <div style={{ display: 'flex', gap: 10 }}>
                <textarea
                  value={pergunta}
                  onChange={(e) => setPergunta(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      enviar();
                    }
                  }}
                  placeholder={`Pergunte para o ${nomeProvedor}... (Enter para enviar, Shift+Enter nova linha)`}
                  rows={2}
                  style={{
                    flex: 1,
                    padding: '12px 16px',
                    borderRadius: 12,
                    border: '1.5px solid var(--borda)',
                    background: 'var(--vidro)',
                    color: 'var(--texto)',
                    fontSize: 14,
                    resize: 'none',
                    fontFamily: 'inherit',
                    lineHeight: 1.5,
                  }}
                />
                <Botao
                  variante="primario"
                  onClick={() => enviar()}
                  disabled={!pergunta.trim() || carregando}
                  style={{ alignSelf: 'flex-end', padding: '12px 18px' }}
                >
                  <Send size={18} />
                </Botao>
              </div>
              <p style={{ fontSize: 11, color: 'var(--texto-secundario)', marginTop: 8 }}>
                💡 Conversas salvas automaticamente no Supabase · Histórico disponível na aba "Histórico"
              </p>
            </>
          )}
        </div>
      )}

      {/* ─── ABA HISTÓRICO ────────────────────────────────────────── */}
      {aba === 'historico' && (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <h3 style={{ margin: 0 }}>Histórico de Conversas AI</h3>
            <Botao
              onClick={() => {
                setHistoricoCarregado(false);
                carregarHistoricoAI().then((h) => { setHistorico(h); setHistoricoCarregado(true); });
              }}
              style={{ fontSize: 12 }}
            >
              <RefreshCw size={13} /> Atualizar
            </Botao>
          </div>

          {!historicoCarregado && (
            <div style={{ textAlign: 'center', padding: 40, color: 'var(--texto-secundario)' }}>
              Carregando histórico...
            </div>
          )}

          {historicoCarregado && historico.length === 0 && (
            <div style={{ textAlign: 'center', padding: 40, color: 'var(--texto-secundario)' }}>
              Nenhuma conversa registrada ainda.
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {historico.map((h, i) => (
              <div
                key={h.id || i}
                onClick={() => setModalHistorico(h)}
                style={{
                  padding: '14px 18px',
                  background: 'var(--vidro)',
                  borderRadius: 12,
                  border: '1px solid var(--borda)',
                  cursor: 'pointer',
                  display: 'flex',
                  gap: 14,
                  alignItems: 'flex-start',
                  transition: 'border-color 0.2s',
                }}
              >
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    background: h.provedor === 'openai' ? '#10a37f20' : '#1a56db20',
                    color: h.provedor === 'openai' ? '#10a37f' : '#1a56db',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <IconeProvedor provedor={h.provedor as ProvedorAI} size={18} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 600,
                      fontSize: 13,
                      marginBottom: 4,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {h.pergunta}
                  </div>
                  <div
                    style={{
                      fontSize: 12,
                      color: 'var(--texto-secundario)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {h.resposta}
                  </div>
                </div>
                <div style={{ flexShrink: 0, textAlign: 'right' }}>
                  <div style={{ fontSize: 11, color: 'var(--texto-secundario)' }}>
                    {h.criado_em ? new Date(h.criado_em).toLocaleDateString('pt-BR') : '—'}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--texto-secundario)', marginTop: 2 }}>{h.modelo}</div>
                  {h.tokens_usados && (
                    <div style={{ fontSize: 10, color: 'var(--texto-secundario)' }}>{h.tokens_usados} tokens</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ─── ABA CONFIG ───────────────────────────────────────────── */}
      {aba === 'config' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div>
            <h3 style={{ margin: '0 0 6px' }}>Conectar Provedores AI</h3>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--texto-secundario)' }}>
              Configure as chaves de API para habilitar os assistentes AI no sistema.
              Obtenha em: <a href="https://platform.openai.com/api-keys" target="_blank" rel="noreferrer" style={{ color: 'var(--marca)' }}>platform.openai.com</a> e{' '}
              <a href="https://console.x.ai" target="_blank" rel="noreferrer" style={{ color: 'var(--marca)' }}>console.x.ai</a>
            </p>
          </div>

          <PainelConfigProvedor
            provedor="openai"
            nomeProvedor="ChatGPT / OpenAI"
            cor="#10a37f"
            configs={configs}
            aoSalvar={() => carregarConfigsAI().then(setConfigs)}
          />

          <PainelConfigProvedor
            provedor="grok"
            nomeProvedor="Grok / xAI"
            cor="#1a56db"
            configs={configs}
            aoSalvar={() => carregarConfigsAI().then(setConfigs)}
          />

          {/* Dicas */}
          <div
            style={{
              padding: '16px 20px',
              background: 'rgba(74, 120, 176, 0.08)',
              borderRadius: 12,
              border: '1px solid rgba(74, 120, 176, 0.2)',
              fontSize: 13,
              lineHeight: 1.7,
              color: 'var(--texto-secundario)',
            }}
          >
            <strong style={{ color: 'var(--texto)', display: 'block', marginBottom: 6 }}>
              💡 Como usar os provedores AI:
            </strong>
            <ul style={{ margin: 0, paddingLeft: 20 }}>
              <li><strong>ChatGPT (GPT-4o Mini)</strong> — Melhor custo-benefício para uso diário</li>
              <li><strong>ChatGPT (GPT-4o)</strong> — Mais inteligente, ideal para análises complexas</li>
              <li><strong>Grok 3</strong> — Acesso a informações em tempo real do X (Twitter)</li>
              <li>Você pode ativar ambos e alternar no chat conforme a necessidade</li>
            </ul>
          </div>
        </div>
      )}

      {/* Modal histórico */}
      <Modal
        titulo="Conversa AI"
        aberto={!!modalHistorico}
        aoFechar={() => setModalHistorico(null)}
      >
        {modalHistorico && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 12 }}>
              <span style={{ padding: '3px 10px', borderRadius: 20, background: 'var(--vidro)', border: '1px solid var(--borda)' }}>
                {modalHistorico.provedor === 'openai' ? '🤖 ChatGPT' : '⚡ Grok'}
              </span>
              <span style={{ padding: '3px 10px', borderRadius: 20, background: 'var(--vidro)', border: '1px solid var(--borda)' }}>
                {modalHistorico.modelo}
              </span>
              <span style={{ padding: '3px 10px', borderRadius: 20, background: 'var(--vidro)', border: '1px solid var(--borda)' }}>
                {modalHistorico.criado_em ? new Date(modalHistorico.criado_em).toLocaleString('pt-BR') : '—'}
              </span>
              {modalHistorico.tokens_usados && (
                <span style={{ padding: '3px 10px', borderRadius: 20, background: 'var(--vidro)', border: '1px solid var(--borda)' }}>
                  {modalHistorico.tokens_usados} tokens
                </span>
              )}
            </div>
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--texto-secundario)', marginBottom: 6 }}>SUA PERGUNTA</div>
              <div style={{ padding: '12px 16px', background: 'var(--vidro)', borderRadius: 10, fontSize: 14, lineHeight: 1.6 }}>
                {modalHistorico.pergunta}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--texto-secundario)', marginBottom: 6 }}>RESPOSTA DA AI</div>
              <div style={{ padding: '12px 16px', background: 'var(--vidro)', borderRadius: 10, fontSize: 14, lineHeight: 1.6, maxHeight: 300, overflowY: 'auto', whiteSpace: 'pre-wrap' }}>
                {modalHistorico.resposta}
              </div>
            </div>
            <Botao
              variante="primario"
              onClick={() => {
                setPergunta(modalHistorico.pergunta);
                setAba('chat');
                setModalHistorico(null);
              }}
            >
              <RefreshCw size={14} /> Repetir esta pergunta no Chat
            </Botao>
          </div>
        )}
      </Modal>

      {/* CSS de animações */}
      <style>{`
        @keyframes bounce {
          0%, 80%, 100% { transform: translateY(0); opacity: 0.6; }
          40% { transform: translateY(-6px); opacity: 1; }
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
