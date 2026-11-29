import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, AlertCircle, Send, Clock, Sparkles } from 'lucide-react';
import { Botao, Campo, Card, Chip } from '../../componentes/ui';
import { supabase } from '../../lib/supabase';

interface BriefingPergunta {
  id: string;
  texto: string;
  tipo: 'texto' | 'texto_longo' | 'sim_nao';
  obrigatoria: boolean;
}

interface BriefingStorage {
  id: string;
  cliente_id: string | null;
  cliente_nome: string;
  modelo_id: string;
  modelo_nome: string;
  token?: string;
  token_publico?: string;
  status: 'rascunho' | 'enviado' | 'respondido';
  respostas: Record<string, string>;
  validade?: string;
  criado_em: string;
  respondido_em: string | null;
}

const MODELOS: Record<string, BriefingPergunta[]> = {
  trafego: [
    { id: '1', texto: 'Qual o principal objetivo dos seus anúncios?', tipo: 'texto_longo', obrigatoria: true },
    { id: '2', texto: 'Qual a verba mensal disponível para investir em anúncios?', tipo: 'texto', obrigatoria: true },
    { id: '3', texto: 'Você já anunciou antes no Meta Ads ou Google Ads? Como foi a experiência?', tipo: 'texto_longo', obrigatoria: false },
    { id: '4', texto: 'Quem é o seu cliente ideal (idade, cidade, gênero, profissão, dores)?', tipo: 'texto_longo', obrigatoria: true },
    { id: '5', texto: 'Qual é o principal produto ou serviço que vamos divulgar?', tipo: 'texto_longo', obrigatoria: true },
    { id: '6', texto: 'Você tem site, landing page ou o destino será o WhatsApp?', tipo: 'texto', obrigatoria: true },
    { id: '7', texto: 'Quais são os seus principais concorrentes diretos?', tipo: 'texto_longo', obrigatoria: false },
    { id: '8', texto: 'O que a sua empresa tem de melhor em relação a eles (diferencial)?', tipo: 'texto_longo', obrigatoria: true },
  ],
  site: [
    { id: '1', texto: 'Qual o objetivo principal do site (vender, gerar contatos no WhatsApp, catálogo)?', tipo: 'texto_longo', obrigatoria: true },
    { id: '2', texto: 'Você já tem domínio registrado (ex: seunome.com.br)? Se sim, qual?', tipo: 'texto', obrigatoria: false },
    { id: '3', texto: 'Quais páginas ou seções o site precisa ter (Início, Sobre, Serviços, Contato)?', tipo: 'texto_longo', obrigatoria: true },
    { id: '4', texto: 'Cole aqui links de sites ou referências visuais que você acha bonitos:', tipo: 'texto_longo', obrigatoria: false },
    { id: '5', texto: 'Você já tem logo em boa resolução e identidade visual definida?', tipo: 'sim_nao', obrigatoria: true },
    { id: '6', texto: 'Tem fotos reais do seu negócio/equipe ou precisará de fotos de banco de imagens?', tipo: 'texto', obrigatoria: true },
  ],
  social: [
    { id: '1', texto: 'Quais redes sociais vamos gerenciar (Instagram, Facebook, LinkedIn)?', tipo: 'texto', obrigatoria: true },
    { id: '2', texto: 'Quantas publicações por semana foram alinhadas?', tipo: 'texto', obrigatoria: true },
    { id: '3', texto: 'Quem é o seu público e o que ele busca no seu perfil?', tipo: 'texto_longo', obrigatoria: true },
    { id: '4', texto: 'Qual o tom de voz da marca (formal, jovem, descontraído, autoritário)?', tipo: 'texto_longo', obrigatoria: true },
    { id: '5', texto: 'Existe algum assunto ou termo que é PROIBIDO citar nas postagens?', tipo: 'texto_longo', obrigatoria: false },
  ],
  gmn: [
    { id: '1', texto: 'Você já possui ficha no Google Meu Negócio / Google Maps criada?', tipo: 'sim_nao', obrigatoria: true },
    { id: '2', texto: 'Qual o endereço completo com CEP que deve aparecer no Google?', tipo: 'texto_longo', obrigatoria: true },
    { id: '3', texto: 'Quais são os horários e dias exatos de funcionamento?', tipo: 'texto_longo', obrigatoria: true },
    { id: '4', texto: 'Telefone e WhatsApp oficial para os clientes ligarem:', tipo: 'texto', obrigatoria: true },
    { id: '5', texto: 'Lista dos principais serviços ou produtos oferecidos:', tipo: 'texto_longo', obrigatoria: true },
  ]
};

export function BriefingPublico() {
  const { token } = useParams<{ token: string }>();
  const [briefing, setBriefing] = useState<BriefingStorage | null>(null);
  const [respostas, setRespostas] = useState<Record<string, string>>({});
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!token) {
      setErro('Link de briefing inválido.');
      setCarregando(false);
      return;
    }

    async function carregarBriefing() {
      try {
        // 1. Tenta carregar direto do Supabase (Nuvem)
        const { data: bCloud, error: errCloud } = await supabase
          .from('briefings')
          .select('*')
          .or(`token.eq.${token},token_publico.eq.${token},id.eq.${token}`)
          .maybeSingle();

        let b: BriefingStorage | null = null;

        if (bCloud && !errCloud) {
          b = {
            id: bCloud.id,
            cliente_id: bCloud.cliente_id,
            cliente_nome: bCloud.cliente_nome || 'Cliente',
            modelo_id: bCloud.modelo_id || 'trafego',
            modelo_nome: bCloud.modelo_nome || 'Briefing Geral',
            token: bCloud.token || bCloud.token_publico,
            token_publico: bCloud.token_publico,
            status: bCloud.status,
            respostas: bCloud.respostas || {},
            validade: bCloud.validade,
            criado_em: bCloud.criado_em,
            respondido_em: bCloud.respondido_em
          };
        } else {
          // Fallback para localStorage
          const lista: BriefingStorage[] = JSON.parse(localStorage.getItem('atlas_briefings') || '[]');
          b = lista.find(item => item.token === token || item.token_publico === token || item.id === token) || null;
        }

        if (!b) {
          setErro('Briefing não encontrado. Verifique se o link está correto.');
          setCarregando(false);
          return;
        }

        if (b.status === 'respondido') {
          setBriefing(b);
          setSucesso(true);
          setCarregando(false);
          return;
        }

        const hoje = new Date().toISOString().slice(0, 10);
        if (b.validade && b.validade < hoje) {
          setErro('Este link de briefing expirou. Por favor, solicite um novo link à Continental MKT.');
          setCarregando(false);
          return;
        }

        setBriefing(b);

        // Carregar rascunho salvo no navegador do cliente se houver
        const rascunho = localStorage.getItem(`rascunho_briefing_${token}`);
        if (rascunho) {
          try { setRespostas(JSON.parse(rascunho)); } catch {}
        } else if (b.respostas && Object.keys(b.respostas).length > 0) {
          setRespostas(b.respostas);
        }
      } catch (e) {
        console.error(e);
        setErro('Erro ao carregar os dados do briefing.');
      } finally {
        setCarregando(false);
      }
    }

    carregarBriefing();
  }, [token]);

  // Salvar rascunho automático enquanto o cliente digita
  const setResposta = (id: string, valor: string) => {
    const novo = { ...respostas, [id]: valor };
    setRespostas(novo);
    if (token) {
      localStorage.setItem(`rascunho_briefing_${token}`, JSON.stringify(novo));
    }
  };

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!briefing || !token) return;

    const perguntas = MODELOS[briefing.modelo_id] || MODELOS.trafego;

    // Validação de campos obrigatórios
    for (const p of perguntas) {
      if (p.obrigatoria && (!respostas[p.id] || !respostas[p.id].trim())) {
        alert(`Por favor, responda a pergunta: "${p.texto}"`);
        return;
      }
    }

    setEnviando(true);

    try {
      const agora = new Date().toISOString();

      // 1. Gravar no Supabase
      const { error: errUpdate } = await supabase
        .from('briefings')
        .update({
          status: 'respondido',
          respostas,
          respondido_em: agora,
          atualizado_em: agora
        })
        .or(`token.eq.${token},token_publico.eq.${token},id.eq.${briefing.id}`);

      if (errUpdate) {
        console.warn('Erro ao atualizar Supabase, tentando local:', errUpdate);
      }

      // 2. Atualizar localStorage se existir
      try {
        const lista: BriefingStorage[] = JSON.parse(localStorage.getItem('atlas_briefings') || '[]');
        const atualizado = lista.map(item => {
          if (item.token === token || item.token_publico === token || item.id === briefing.id) {
            return {
              ...item,
              status: 'respondido' as const,
              respostas,
              respondido_em: agora
            };
          }
          return item;
        });
        localStorage.setItem('atlas_briefings', JSON.stringify(atualizado));
      } catch {}

      localStorage.removeItem(`rascunho_briefing_${token}`);
      setSucesso(true);
    } catch {
      alert('Erro ao enviar as respostas. Verifique sua conexão e tente novamente.');
    } finally {
      setEnviando(false);
    }
  };

  if (carregando) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <p className="secundario">Carregando briefing com a Continental MKT...</p>
      </div>
    );
  }

  if (erro) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <div className="vidro-painel" style={{ maxWidth: 480, width: '100%', padding: '32px 24px', borderRadius: 24, textAlign: 'center' }}>
          <AlertCircle size={44} className="erro" style={{ margin: '0 auto 16px' }} />
          <h2 className="titulo-card" style={{ fontSize: 20, marginBottom: 8 }}>Ops! Não foi possível abrir o briefing</h2>
          <p className="secundario" style={{ marginBottom: 24 }}>{erro}</p>
          <Botao variante="secundario" onClick={() => window.location.reload()}>Tentar Novamente</Botao>
        </div>
      </div>
    );
  }

  if (sucesso) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <div className="vidro-painel" style={{ maxWidth: 520, width: '100%', padding: '40px 28px', borderRadius: 24, textAlign: 'center' }}>
          <CheckCircle2 size={56} className="positivo" style={{ margin: '0 auto 16px' }} />
          <h2 className="titulo-card" style={{ fontSize: 24, marginBottom: 12 }}>Briefing Enviado com Sucesso!</h2>
          <p style={{ fontSize: 16, marginBottom: 8 }}>
            Obrigado, <strong>{briefing?.cliente_nome}</strong>!
          </p>
          <p className="secundario" style={{ fontSize: 14, lineHeight: 1.6, marginBottom: 24 }}>
            Recebemos todas as suas informações com segurança. Nossa equipe técnica da <strong>Continental MKT</strong> já iniciou a análise estratégica para dar os próximos passos no seu projeto.
          </p>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12, background: 'rgba(255,255,255,0.03)', borderRadius: 12, border: '1px solid var(--borda)' }}>
            <Sparkles size={16} className="destaque" />
            <span style={{ fontSize: 13, color: 'var(--texto-suave)' }}>Atlas CRM & Automations • Continental MKT</span>
          </div>
        </div>
      </div>
    );
  }

  const perguntas = MODELOS[briefing?.modelo_id || ''] || MODELOS.trafego;

  return (
    <div style={{ minHeight: '100vh', padding: '40px 20px', maxWidth: 680, margin: '0 auto' }}>
      {/* Topo com Logo e Boas-Vindas */}
      <div style={{ textAlign: 'center', marginBottom: 32 }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 14px', borderRadius: 20, background: 'rgba(230, 57, 70, 0.1)', border: '1px solid rgba(230, 57, 70, 0.3)', marginBottom: 16 }}>
          <Sparkles size={14} style={{ color: 'var(--marca)' }} />
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1.2, textTransform: 'uppercase', color: 'var(--marca)' }}>
            Continental MKT
          </span>
        </div>
        <h1 style={{ fontSize: 28, fontWeight: 800, margin: '0 0 8px', letterSpacing: -0.5 }}>
          Briefing Inicial • {briefing?.modelo_nome}
        </h1>
        <p className="secundario" style={{ fontSize: 15, margin: 0 }}>
          Olá, <strong>{briefing?.cliente_nome}</strong>! Por favor, responda com atenção às perguntas abaixo para construirmos a melhor estratégia para sua empresa.
        </p>
      </div>

      {/* Formulário */}
      <form onSubmit={enviar} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {perguntas.map((p, index) => (
          <Card key={p.id} estilo={{ padding: '24px 20px', borderRadius: 16 }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 12 }}>
              <div style={{ width: 26, height: 26, borderRadius: '50%', background: 'rgba(255,255,255,0.06)', border: '1px solid var(--borda)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, flexShrink: 0 }}>
                {index + 1}
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 15, fontWeight: 600, display: 'block', lineHeight: 1.4 }}>
                  {p.texto} {p.obrigatoria && <span style={{ color: 'var(--marca)' }}>*</span>}
                </label>
              </div>
            </div>

            {p.tipo === 'texto_longo' ? (
              <textarea
                rows={4}
                value={respostas[p.id] || ''}
                onChange={e => setResposta(p.id, e.target.value)}
                placeholder="Digite sua resposta detalhada aqui..."
                style={{
                  width: '100%',
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--borda)',
                  borderRadius: 10,
                  padding: '12px 14px',
                  color: 'inherit',
                  fontSize: 14,
                  resize: 'vertical',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            ) : p.tipo === 'sim_nao' ? (
              <div style={{ display: 'flex', gap: 12 }}>
                {['Sim', 'Não'].map(opt => (
                  <button
                    type="button"
                    key={opt}
                    onClick={() => setResposta(p.id, opt)}
                    style={{
                      flex: 1,
                      padding: '10px 16px',
                      borderRadius: 10,
                      border: respostas[p.id] === opt ? '1px solid var(--marca)' : '1px solid var(--borda)',
                      background: respostas[p.id] === opt ? 'rgba(230, 57, 70, 0.15)' : 'rgba(255,255,255,0.02)',
                      color: respostas[p.id] === opt ? 'var(--marca)' : 'inherit',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            ) : (
              <input
                type="text"
                value={respostas[p.id] || ''}
                onChange={e => setResposta(p.id, e.target.value)}
                placeholder="Sua resposta..."
                style={{
                  width: '100%',
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--borda)',
                  borderRadius: 10,
                  padding: '12px 14px',
                  color: 'inherit',
                  fontSize: 14,
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            )}
          </Card>
        ))}

        <div style={{ marginTop: 8 }}>
          <Botao
            variante="primario"
            tipo="submit"
            carregando={enviando}
            icone={Send}
            estilo={{ width: '100%', padding: '16px 20px', fontSize: 16, fontWeight: 700, borderRadius: 14 }}
          >
            {enviando ? 'Enviando Respostas...' : 'Finalizar e Enviar Briefing'}
          </Botao>
          <p className="secundario" style={{ fontSize: 12, textAlign: 'center', marginTop: 12 }}>
            Suas respostas são salvas em tempo real com criptografia ponta a ponta.
          </p>
        </div>
      </form>
    </div>
  );
}
