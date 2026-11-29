import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, AlertCircle, Sparkles, Send, Edit3, MessageSquare, Instagram, Facebook } from 'lucide-react';
import { Botao, Chip } from '../../componentes/ui';
import { data } from '../../lib/formato';
import { supabase } from '../../lib/supabase';

interface PostConteudoStorage {
  id: string;
  cliente_id: string;
  cliente_nome?: string;
  titulo: string;
  legenda: string;
  formato: string;
  rede: string;
  agendado_para: string | null;
  status: 'ideia' | 'producao' | 'aprovacao' | 'ajustes' | 'aprovado' | 'publicado';
  imagem_url?: string;
  comentario_ajuste?: string;
  token?: string;
}

export function AprovacaoPublica() {
  const { token } = useParams<{ token: string }>();
  const [post, setPost] = useState<PostConteudoStorage | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [comentarioAjuste, setComentarioAjuste] = useState('');
  const [modalAjusteAberto, setModalAjusteAberto] = useState(false);
  const [sucessoAprovado, setSucessoAprovado] = useState(false);
  const [sucessoAjuste, setSucessoAjuste] = useState(false);
  const [processando, setProcessando] = useState(false);

  useEffect(() => {
    if (!token) {
      setErro('Link de aprovação inválido.');
      setCarregando(false);
      return;
    }

    async function carregarPost() {
      try {
        // 1. Tenta carregar do Supabase
        const { data: pCloud, error: errCloud } = await supabase
          .from('conteudos')
          .select('*')
          .or(`token.eq.${token},id.eq.${token}`)
          .maybeSingle();

        let p: PostConteudoStorage | null = null;
        if (pCloud && !errCloud) {
          p = {
            id: pCloud.id,
            cliente_id: pCloud.cliente_id,
            cliente_nome: pCloud.cliente_nome || 'Cliente',
            titulo: pCloud.titulo,
            legenda: pCloud.legenda,
            formato: pCloud.formato,
            rede: pCloud.rede,
            agendado_para: pCloud.agendado_para,
            status: pCloud.status,
            imagem_url: pCloud.imagem_url || (Array.isArray(pCloud.midias) && pCloud.midias[0]),
            comentario_ajuste: pCloud.comentario_ajuste,
            token: pCloud.token
          };
        } else {
          // Fallback para localStorage
          const posts: PostConteudoStorage[] = JSON.parse(localStorage.getItem('atlas_conteudo') || '[]');
          p = posts.find(item => item.token === token || item.id === token) || null;
        }

        if (!p) {
          setErro('Publicação ou criativo não encontrado.');
          setCarregando(false);
          return;
        }

        setPost(p);
        if (p.status === 'aprovado') {
          setSucessoAprovado(true);
        } else if (p.status === 'ajustes') {
          setSucessoAjuste(true);
        }
      } catch (e) {
        console.error(e);
        setErro('Erro ao carregar os dados do criativo.');
      } finally {
        setCarregando(false);
      }
    }

    carregarPost();
  }, [token]);

  const aprovar = async () => {
    if (!post) return;
    setProcessando(true);
    try {
      const agora = new Date().toISOString();

      // 1. Grava no Supabase
      await supabase
        .from('conteudos')
        .update({
          status: 'aprovado',
          comentario_ajuste: null,
          atualizado_em: agora
        })
        .or(`token.eq.${token},id.eq.${post.id}`);

      // 2. Atualiza localStorage se existir
      try {
        const posts: PostConteudoStorage[] = JSON.parse(localStorage.getItem('atlas_conteudo') || '[]');
        const atualizados = posts.map(item => {
          if (item.id === post.id || item.token === token) {
            return {
              ...item,
              status: 'aprovado' as const,
              comentario_ajuste: undefined
            };
          }
          return item;
        });
        localStorage.setItem('atlas_conteudo', JSON.stringify(atualizados));
      } catch {}

      setSucessoAprovado(true);
    } catch {
      alert('Erro ao aprovar publicação. Verifique sua conexão e tente novamente.');
    } finally {
      setProcessando(false);
    }
  };

  const solicitarAjustes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!post || !comentarioAjuste.trim()) {
      alert('Por favor, descreva os ajustes necessários.');
      return;
    }
    setProcessando(true);
    try {
      const agora = new Date().toISOString();

      // 1. Grava no Supabase
      await supabase
        .from('conteudos')
        .update({
          status: 'ajustes',
          comentario_ajuste: comentarioAjuste,
          atualizado_em: agora
        })
        .or(`token.eq.${token},id.eq.${post.id}`);

      // 2. Atualiza localStorage se existir
      try {
        const posts: PostConteudoStorage[] = JSON.parse(localStorage.getItem('atlas_conteudo') || '[]');
        const atualizados = posts.map(item => {
          if (item.id === post.id || item.token === token) {
            return {
              ...item,
              status: 'ajustes' as const,
              comentario_ajuste: comentarioAjuste
            };
          }
          return item;
        });
        localStorage.setItem('atlas_conteudo', JSON.stringify(atualizados));
      } catch {}

      setModalAjusteAberto(false);
      setSucessoAjuste(true);
    } catch {
      alert('Erro ao registrar ajustes. Verifique sua conexão e tente novamente.');
    } finally {
      setProcessando(false);
    }
  };

  if (carregando) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <p className="secundario">Carregando conteúdo para aprovação...</p>
      </div>
    );
  }

  if (erro) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <div className="vidro-painel" style={{ maxWidth: 480, width: '100%', padding: '32px 24px', borderRadius: 24, textAlign: 'center' }}>
          <AlertCircle size={44} className="erro" style={{ margin: '0 auto 16px' }} />
          <h2 className="titulo-card" style={{ fontSize: 20, marginBottom: 8 }}>Ops! Conteúdo indisponível</h2>
          <p className="secundario">{erro}</p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', padding: '32px 16px', maxWidth: 540, margin: '0 auto' }}>
      {/* Topo com Logo */}
      <div style={{ textAlign: 'center', marginBottom: 24 }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '4px 12px', borderRadius: 20, background: 'rgba(230, 57, 70, 0.1)', border: '1px solid rgba(230, 57, 70, 0.3)', marginBottom: 12 }}>
          <Sparkles size={13} style={{ color: 'var(--marca)' }} />
          <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1.2, textTransform: 'uppercase', color: 'var(--marca)' }}>
            Continental MKT
          </span>
        </div>
        <h1 style={{ fontSize: 22, fontWeight: 800, margin: '0 0 6px' }}>Central de Aprovação de Conteúdo</h1>
        <p className="secundario" style={{ fontSize: 13, margin: 0 }}>
          {post?.cliente_nome ? `Cliente: ${post.cliente_nome}` : 'Revise a arte e a legenda antes da publicação'}
        </p>
      </div>

      {/* Feed Card estilo Instagram */}
      <div className="vidro-painel" style={{ borderRadius: 20, overflow: 'hidden', border: '1px solid var(--borda)', marginBottom: 20 }}>
        {/* Cabeçalho do Post */}
        <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--borda)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 34, height: 34, borderRadius: '50%', background: 'linear-gradient(135deg, #E63946, #FF7B00)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: 14 }}>
              C
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700 }}>{post?.titulo}</div>
              <div style={{ fontSize: 11, color: 'var(--texto-suave)', textTransform: 'capitalize' }}>
                {post?.rede} • {post?.formato}
              </div>
            </div>
          </div>
          {post?.rede === 'instagram' ? <Instagram size={18} className="destaque" /> : <Facebook size={18} className="destaque" />}
        </div>

        {/* Mídia / Imagem */}
        <div style={{ width: '100%', minHeight: 320, background: '#0a0a0a', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
          {post?.imagem_url ? (
            <img src={post.imagem_url} alt={post.titulo} style={{ width: '100%', height: 'auto', maxHeight: 500, objectFit: 'contain', display: 'block' }} />
          ) : (
            <div style={{ textAlign: 'center', padding: 40, color: 'var(--texto-suave)' }}>
              <div style={{ fontSize: 40, marginBottom: 8 }}>🖼️</div>
              <p style={{ margin: 0, fontSize: 13 }}>Imagem de demonstração ou carrossel</p>
            </div>
          )}
        </div>

        {/* Legenda */}
        <div style={{ padding: '16px', fontSize: 14, lineHeight: 1.6, borderTop: '1px solid var(--borda)', background: 'rgba(255,255,255,0.01)' }}>
          <div style={{ fontWeight: 600, marginBottom: 6, fontSize: 12, color: 'var(--texto-suave)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
            Legenda da Publicação:
          </div>
          <div style={{ whiteSpace: 'pre-wrap', color: 'var(--texto)' }}>
            {post?.legenda || <em className="secundario">Sem legenda cadastrada.</em>}
          </div>
          {post?.agendado_para && (
            <div style={{ marginTop: 12, fontSize: 12, color: 'var(--texto-suave)' }}>
              📅 Previsão de publicação: <strong>{data(post.agendado_para)}</strong>
            </div>
          )}
        </div>
      </div>

      {/* Estados de Sucesso / Alertas */}
      {sucessoAprovado ? (
        <div className="vidro-painel" style={{ padding: '24px 20px', borderRadius: 16, textAlign: 'center', border: '1px solid rgba(46, 204, 113, 0.4)', background: 'rgba(46, 204, 113, 0.05)' }}>
          <CheckCircle2 size={40} className="positivo" style={{ margin: '0 auto 10px' }} />
          <h3 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 6px' }}>Conteúdo Aprovado com Sucesso!</h3>
          <p className="secundario" style={{ fontSize: 13, margin: 0 }}>
            Muito obrigado! Nossa equipe já foi notificada e esta publicação está programada para ir ao ar no prazo.
          </p>
        </div>
      ) : sucessoAjuste ? (
        <div className="vidro-painel" style={{ padding: '24px 20px', borderRadius: 16, textAlign: 'center', border: '1px solid rgba(243, 156, 18, 0.4)', background: 'rgba(243, 156, 18, 0.05)' }}>
          <MessageSquare size={40} className="atencao" style={{ margin: '0 auto 10px' }} />
          <h3 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 6px' }}>Solicitação de Ajustes Enviada!</h3>
          <p className="secundario" style={{ fontSize: 13, margin: 0 }}>
            Recebemos suas observações e nossa equipe de criação já está aplicando as melhorias solicitadas.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Botao
            variante="primario"
            onClick={aprovar}
            carregando={processando}
            icone={CheckCircle2}
            estilo={{ width: '100%', padding: '16px', fontSize: 16, fontWeight: 700, borderRadius: 14 }}
          >
            Aprovar Publicação
          </Botao>

          <Botao
            variante="secundario"
            onClick={() => setModalAjusteAberto(true)}
            icone={Edit3}
            estilo={{ width: '100%', padding: '14px', fontSize: 14, borderRadius: 14 }}
          >
            Solicitar Ajustes na Arte ou Texto
          </Botao>
        </div>
      )}

      {/* Modal Ajuste */}
      {modalAjusteAberto && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: 16 }}>
          <div className="vidro-painel" style={{ maxWidth: 440, width: '100%', padding: 24, borderRadius: 20 }}>
            <h3 style={{ fontSize: 18, fontWeight: 700, marginTop: 0, marginBottom: 8 }}>Solicitar Ajustes</h3>
            <p className="secundario" style={{ fontSize: 13, marginBottom: 16 }}>
              Descreva com detalhes o que gostaria de alterar na imagem ou no texto:
            </p>
            <form onSubmit={solicitarAjustes}>
              <textarea
                rows={4}
                required
                value={comentarioAjuste}
                onChange={e => setComentarioAjuste(e.target.value)}
                placeholder="Ex: Gostaria de trocar a foto do fundo e alterar o valor no texto..."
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
                  boxSizing: 'border-box',
                  marginBottom: 16
                }}
              />
              <div style={{ display: 'flex', gap: 10 }}>
                <Botao tipo="button" variante="secundario" onClick={() => setModalAjusteAberto(false)} estilo={{ flex: 1 }}>
                  Cancelar
                </Botao>
                <Botao tipo="submit" variante="primario" carregando={processando} icone={Send} estilo={{ flex: 1 }}>
                  Enviar Ajuste
                </Botao>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
