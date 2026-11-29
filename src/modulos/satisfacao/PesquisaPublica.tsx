import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, AlertCircle, HeartHandshake, Send, Sparkles } from 'lucide-react';
import { Botao } from '../../componentes/ui';
import { supabase } from '../../lib/supabase';

interface PesquisaStorage {
  id: string;
  cliente_id: string;
  cliente_nome: string;
  token?: string;
  token_publico?: string;
  nota: number | null;
  comentario: string;
  status: 'pendente' | 'respondida';
  criado_em: string;
  respondido_em: string | null;
}

export function PesquisaPublica() {
  const { token } = useParams<{ token: string }>();
  const [pesquisa, setPesquisa] = useState<PesquisaStorage | null>(null);
  const [notaSel, setNotaSel] = useState<number | null>(null);
  const [comentario, setComentario] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!token) {
      setErro('Link de avaliação inválido.');
      setCarregando(false);
      return;
    }

    async function carregarPesquisa() {
      try {
        // 1. Tenta carregar do Supabase
        const { data: pCloud, error: errCloud } = await supabase
          .from('pesquisas')
          .select('*')
          .or(`token.eq.${token},token_publico.eq.${token},id.eq.${token}`)
          .maybeSingle();

        let p: PesquisaStorage | null = null;
        if (pCloud && !errCloud) {
          p = {
            id: pCloud.id,
            cliente_id: pCloud.cliente_id,
            cliente_nome: pCloud.cliente_nome || 'Cliente',
            token: pCloud.token || pCloud.token_publico,
            token_publico: pCloud.token_publico,
            nota: pCloud.nota,
            comentario: pCloud.comentario || '',
            status: pCloud.status || (pCloud.nota !== null ? 'respondida' : 'pendente'),
            criado_em: pCloud.criado_em,
            respondido_em: pCloud.respondida_em || pCloud.respondido_em
          };
        } else {
          // Fallback para localStorage
          const lista: PesquisaStorage[] = JSON.parse(localStorage.getItem('atlas_nps') || '[]');
          p = lista.find(item => item.token === token || item.id === token) || null;
        }

        if (!p) {
          setErro('Pesquisa de satisfação não encontrada.');
          setCarregando(false);
          return;
        }

        if (p.status === 'respondida' || p.nota !== null) {
          setPesquisa(p);
          setSucesso(true);
          setCarregando(false);
          return;
        }

        setPesquisa(p);
      } catch (e) {
        console.error(e);
        setErro('Erro ao carregar a avaliação.');
      } finally {
        setCarregando(false);
      }
    }

    carregarPesquisa();
  }, [token]);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (notaSel === null) {
      alert('Por favor, selecione uma nota de 0 a 10.');
      return;
    }
    if (!pesquisa) return;

    setEnviando(true);
    try {
      const agora = new Date().toISOString();

      // 1. Grava no Supabase
      await supabase
        .from('pesquisas')
        .update({
          nota: notaSel,
          comentario,
          status: 'respondida',
          respondida_em: agora,
          atualizado_em: agora
        })
        .or(`token.eq.${token},token_publico.eq.${token},id.eq.${pesquisa.id}`);

      // 2. Atualiza localStorage se existir
      try {
        const lista: PesquisaStorage[] = JSON.parse(localStorage.getItem('atlas_nps') || '[]');
        const atualizadas = lista.map(item => {
          if (item.token === token || item.id === pesquisa.id) {
            return {
              ...item,
              nota: notaSel,
              comentario,
              status: 'respondida' as const,
              respondido_em: agora
            };
          }
          return item;
        });
        localStorage.setItem('atlas_nps', JSON.stringify(atualizadas));
      } catch {}

      setSucesso(true);
    } catch {
      alert('Erro ao registrar resposta. Verifique sua conexão e tente novamente.');
    } finally {
      setEnviando(false);
    }
  };

  if (carregando) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <p className="secundario">Carregando pesquisa...</p>
      </div>
    );
  }

  if (erro) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <div className="vidro-painel" style={{ maxWidth: 480, width: '100%', padding: '32px 24px', borderRadius: 24, textAlign: 'center' }}>
          <AlertCircle size={44} className="erro" style={{ margin: '0 auto 16px' }} />
          <h2 className="titulo-card" style={{ fontSize: 20, marginBottom: 8 }}>Aviso</h2>
          <p className="secundario">{erro}</p>
        </div>
      </div>
    );
  }

  if (sucesso) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <div className="vidro-painel" style={{ maxWidth: 500, width: '100%', padding: '40px 28px', borderRadius: 24, textAlign: 'center' }}>
          <CheckCircle2 size={56} className="positivo" style={{ margin: '0 auto 16px' }} />
          <h2 className="titulo-card" style={{ fontSize: 24, marginBottom: 12 }}>Muito obrigado pela avaliação!</h2>
          <p style={{ fontSize: 16, marginBottom: 12 }}>
            Sua opinião é fundamental para aprimorarmos os serviços prestados pela <strong>Continental MKT</strong> para você, <strong>{pesquisa?.cliente_nome}</strong>.
          </p>
          <p className="secundario" style={{ fontSize: 14 }}>
            Continuamos empenhados em buscar sempre o melhor resultado para o seu negócio!
          </p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', padding: '40px 20px', maxWidth: 600, margin: '0 auto', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
      <div style={{ textAlign: 'center', marginBottom: 28 }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 14px', borderRadius: 20, background: 'rgba(230, 57, 70, 0.1)', border: '1px solid rgba(230, 57, 70, 0.3)', marginBottom: 16 }}>
          <Sparkles size={14} style={{ color: 'var(--marca)' }} />
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1.2, textTransform: 'uppercase', color: 'var(--marca)' }}>
            Continental MKT
          </span>
        </div>
        <h1 style={{ fontSize: 24, fontWeight: 800, margin: '0 0 8px' }}>Pesquisa de Satisfação</h1>
        <p className="secundario" style={{ fontSize: 15, margin: 0 }}>
          Olá, <strong>{pesquisa?.cliente_nome}</strong>! Em uma escala de 0 a 10, o quanto você recomendaria os nossos serviços para um amigo ou colega de trabalho?
        </p>
      </div>

      <form onSubmit={enviar} className="vidro-painel" style={{ padding: '32px 24px', borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 24 }}>
        {/* Régua de notas de 0 a 10 */}
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(11, 1fr)', gap: 6, marginBottom: 12 }}>
            {Array.from({ length: 11 }).map((_, i) => {
              const sel = notaSel === i;
              const cor = i >= 9 ? '#2ECC71' : i >= 7 ? '#F1C40F' : '#E74C3C';
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => setNotaSel(i)}
                  style={{
                    aspectRatio: '1',
                    borderRadius: 10,
                    border: sel ? `2px solid ${cor}` : '1px solid var(--borda)',
                    background: sel ? cor : 'rgba(255,255,255,0.03)',
                    color: sel ? '#fff' : 'inherit',
                    fontSize: 15,
                    fontWeight: 700,
                    cursor: 'pointer',
                    transition: 'all 0.15s'
                  }}
                >
                  {i}
                </button>
              );
            })}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--texto-suave)', padding: '0 4px' }}>
            <span>0 = Não recomendaria</span>
            <span>10 = Recomendo com certeza!</span>
          </div>
        </div>

        {/* Comentário opcional */}
        <div>
          <label style={{ fontSize: 14, fontWeight: 600, display: 'block', marginBottom: 8 }}>
            Conte-nos o motivo da sua nota ou deixe uma sugestão para nossa equipe (opcional):
          </label>
          <textarea
            rows={4}
            value={comentario}
            onChange={e => setComentario(e.target.value)}
            placeholder="O que estamos fazendo bem? O que podemos melhorar?"
            style={{
              width: '100%',
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid var(--borda)',
              borderRadius: 12,
              padding: '12px 14px',
              color: 'inherit',
              fontSize: 14,
              resize: 'vertical',
              outline: 'none',
              boxSizing: 'border-box'
            }}
          />
        </div>

        <Botao
          variante="primario"
          tipo="submit"
          carregando={enviando}
          icone={Send}
          estilo={{ width: '100%', padding: '16px', fontSize: 16, fontWeight: 700, borderRadius: 14 }}
        >
          {enviando ? 'Enviando Avaliação...' : 'Enviar Minha Avaliação'}
        </Botao>
      </form>
    </div>
  );
}
