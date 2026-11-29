import { useState, useMemo, useEffect } from 'react';
import { HeartHandshake, Plus, Send, Copy, AlertTriangle, CheckCircle2, MessageCircle, Trash2, ExternalLink, RefreshCw } from 'lucide-react';
import { Botao, BotaoIcone, CabecalhoTela, Campo, Card, Chip, Modal, Vazio, useAvisar, Barra } from '../../componentes/ui';
import { useLista } from '../../lib/hooks';
import { data, hoje } from '../../lib/formato';
import { novoId } from '../../lib/ids';
import { supabase } from '../../lib/supabase';
import type { Cliente } from '../../lib/tipos';

export interface PesquisaNPS {
  id: string;
  cliente_id: string;
  cliente_nome: string;
  token: string;
  nota: number | null;
  comentario: string;
  status: 'pendente' | 'respondida';
  criado_em: string;
  respondido_em: string | null;
}

function carregarLocal(): PesquisaNPS[] {
  try { return JSON.parse(localStorage.getItem('atlas_nps') || '[]'); } catch { return []; }
}
function salvarStorage(l: PesquisaNPS[]) { localStorage.setItem('atlas_nps', JSON.stringify(l)); }

export function Satisfacao() {
  const [pesquisas, setPesquisas] = useState<PesquisaNPS[]>(carregarLocal);
  const [sincronizando, setSincronizando] = useState(false);
  const clientes = useLista<Cliente>('clientes') ?? [];
  const avisar = useAvisar();

  const [formAberto, setFormAberto] = useState(false);
  const [clienteId, setClienteId] = useState('');

  const carregarNuvem = async () => {
    setSincronizando(true);
    try {
      const { data, error } = await supabase
        .from('pesquisas')
        .select('*')
        .order('criado_em', { ascending: false });

      if (data && !error && data.length > 0) {
        const mapeados: PesquisaNPS[] = data.map((p: any) => ({
          id: p.id,
          cliente_id: p.cliente_id,
          cliente_nome: p.cliente_nome || 'Cliente',
          token: p.token || p.token_publico,
          nota: p.nota,
          comentario: p.comentario || '',
          status: p.status || (p.nota !== null ? 'respondida' : 'pendente'),
          criado_em: p.criado_em,
          respondido_em: p.respondida_em || p.respondido_em
        }));
        setPesquisas(mapeados);
        salvarStorage(mapeados);
      }
    } catch (e) {
      console.warn('Erro ao carregar pesquisas do Supabase:', e);
    } finally {
      setSincronizando(false);
    }
  };

  useEffect(() => {
    carregarNuvem();
  }, []);

  const salvar = async (l: PesquisaNPS[], itemModificado?: PesquisaNPS) => {
    setPesquisas(l);
    salvarStorage(l);

    if (itemModificado) {
      try {
        await supabase.from('pesquisas').upsert({
          id: itemModificado.id,
          cliente_id: itemModificado.cliente_id,
          cliente_nome: itemModificado.cliente_nome,
          data_envio: itemModificado.criado_em.slice(0, 10),
          token: itemModificado.token,
          token_publico: itemModificado.token,
          nota: itemModificado.nota,
          comentario: itemModificado.comentario,
          status: itemModificado.status,
          respondida_em: itemModificado.respondido_em,
          criado_em: itemModificado.criado_em,
          atualizado_em: new Date().toISOString()
        });
      } catch (err) {
        console.warn('Erro ao salvar pesquisa no Supabase:', err);
      }
    }
  };

  const respondidas = useMemo(() => pesquisas.filter(p => p.status === 'respondida' && p.nota !== null), [pesquisas]);

  // Estatísticas NPS
  const stats = useMemo(() => {
    if (respondidas.length === 0) return { score: 0, promotores: 0, neutros: 0, detratores: 0, media: 0 };
    const prom = respondidas.filter(p => p.nota! >= 9).length;
    const neut = respondidas.filter(p => p.nota! >= 7 && p.nota! <= 8).length;
    const detr = respondidas.filter(p => p.nota! <= 6).length;
    const total = respondidas.length;
    const score = Math.round(((prom - detr) / total) * 100);
    const media = respondidas.reduce((acc, p) => acc + p.nota!, 0) / total;
    return { score, promotores: prom, neutros: neut, detratores: detr, media: Number(media.toFixed(1)) };
  }, [respondidas]);

  const detratores = useMemo(() => respondidas.filter(p => p.nota! <= 6), [respondidas]);

  const criarPesquisa = async () => {
    if (!clienteId) { avisar('Selecione um cliente.'); return; }
    const cli = clientes.find(c => c.id === clienteId);
    const nova: PesquisaNPS = {
      id: novoId(),
      cliente_id: clienteId,
      cliente_nome: cli?.nome || 'Cliente',
      token: novoId().replace(/-/g, '').slice(0, 16),
      nota: null,
      comentario: '',
      status: 'pendente',
      criado_em: new Date().toISOString(),
      respondido_em: null
    };
    await salvar([nova, ...pesquisas], nova);
    setFormAberto(false);
    setClienteId('');
    avisar('Pesquisa criada e sincronizada na Nuvem!');
  };

  const copiarLink = (p: PesquisaNPS) => {
    const link = `${window.location.origin}/nps/${p.token}`;
    navigator.clipboard?.writeText(link).then(() => avisar('Link copiado!'));
  };

  const enviarWhats = (p: PesquisaNPS) => {
    const link = `${window.location.origin}/nps/${p.token}`;
    const msg = encodeURIComponent(
      `Olá ${p.cliente_nome}! Tudo bem? 😊\n\n` +
      `Gostaríamos muito de saber a sua opinião sincera sobre a nossa parceria e os serviços prestados pela Continental MKT.\n\n` +
      `Leva menos de 1 minuto para responder:\n👉 ${link}\n\n` +
      `Sua avaliação nos ajuda a melhorar sempre. Muito obrigado!`
    );
    const cli = clientes.find(c => c.id === p.cliente_id);
    const tel = (cli?.whatsapp || cli?.telefone || '').replace(/\D/g, '');
    window.open(`https://wa.me/${tel ? '55' + tel : ''}?text=${msg}`, '_blank');
  };

  const excluir = async (id: string) => {
    const nova = pesquisas.filter(p => p.id !== id);
    setPesquisas(nova);
    salvarStorage(nova);
    try {
      await supabase.from('pesquisas').delete().eq('id', id);
    } catch {}
    avisar('Pesquisa excluída');
  };

  return (
    <>
      <CabecalhoTela
        titulo="Pesquisa de Satisfação & NPS"
        icone={<HeartHandshake size={28} strokeWidth={1.6} />}
        subtitulo="Acompanhe o termômetro dos clientes com sincronização direta no Supabase"
        acoes={
          <div className="linha" style={{ gap: 8 }}>
            <Botao onClick={carregarNuvem} carregando={sincronizando} icone={RefreshCw}>
              Atualizar
            </Botao>
            <Botao variante="primario" onClick={() => setFormAberto(true)}>
              <Plus size={17} /> Nova Pesquisa NPS
            </Botao>
          </div>
        }
      />

      {/* Cards de Métricas NPS */}
      <div className="grade grade-4" style={{ marginBottom: 16 }}>
        <Card>
          <p className="pequeno secundario">Score NPS Geral</p>
          <div className="linha" style={{ alignItems: 'baseline', gap: 8, marginTop: 4 }}>
            <span style={{ fontSize: 32, fontWeight: 800, color: stats.score >= 50 ? '#2ECC71' : stats.score >= 0 ? '#F1C40F' : '#E74C3C' }}>
              {stats.score > 0 ? `+${stats.score}` : stats.score}
            </span>
            <span className="pequeno secundario">/ 100</span>
          </div>
          <p className="pequeno secundario" style={{ marginTop: 4 }}>Nota média: <strong>{stats.media}</strong> de 10</p>
        </Card>

        <Card>
          <p className="pequeno secundario">Promotores (9 a 10)</p>
          <div style={{ fontSize: 28, fontWeight: 700, color: '#2ECC71', marginTop: 4 }}>{stats.promotores}</div>
          <p className="pequeno secundario" style={{ marginTop: 4 }}>Amam o serviço e indicam</p>
        </Card>

        <Card>
          <p className="pequeno secundario">Neutros (7 a 8)</p>
          <div style={{ fontSize: 28, fontWeight: 700, color: '#F1C40F', marginTop: 4 }}>{stats.neutros}</div>
          <p className="pequeno secundario" style={{ marginTop: 4 }}>Satisfeitos, mas vulneráveis</p>
        </Card>

        <Card>
          <p className="pequeno secundario">Detratores (0 a 6)</p>
          <div style={{ fontSize: 28, fontWeight: 700, color: '#E74C3C', marginTop: 4 }}>{stats.detratores}</div>
          <p className="pequeno secundario" style={{ marginTop: 4 }}>Risco iminente de cancelamento</p>
        </Card>
      </div>

      {/* Alerta de Detratores */}
      {detratores.length > 0 && (
        <Card estilo={{ borderLeft: '4px solid #E74C3C', marginBottom: 16 }}>
          <div className="linha" style={{ gap: 8, color: '#E74C3C', fontWeight: 600 }}>
            <AlertTriangle size={18} />
            Atenção Crítica: Clientes Detratores Identificados!
          </div>
          <p className="pequeno secundario" style={{ marginTop: 4 }}>
            Estes clientes deram nota abaixo de 7. Recomendamos entrar em contato imediatamente para entender o ocorrido e reverter a situação:
          </p>
          <div className="coluna" style={{ gap: 8, marginTop: 10 }}>
            {detratores.map(d => (
              <div key={d.id} className="vidro-painel" style={{ padding: '8px 12px', borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong>{d.cliente_nome}</strong> • Nota: <span style={{ color: '#E74C3C', fontWeight: 700 }}>{d.nota}</span>
                  {d.comentario && <p className="pequeno secundario" style={{ margin: '2px 0 0' }}>"{d.comentario}"</p>}
                </div>
                <Botao onClick={() => enviarWhats(d)} style={{ padding: '4px 10px', fontSize: 12 }}>
                  <MessageCircle size={13} /> Chamar no Whats
                </Botao>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Lista de Pesquisas */}
      {pesquisas.length === 0 ? (
        <Vazio texto="Nenhuma pesquisa de satisfação criada ainda." acao={<Botao variante="primario" onClick={() => setFormAberto(true)}><Plus size={15} /> Criar Primeira Pesquisa</Botao>} />
      ) : (
        <Card>
          <div className="lista">
            {pesquisas.map(p => {
              const respondida = p.status === 'respondida' && p.nota !== null;
              const corNota = p.nota! >= 9 ? '#2ECC71' : p.nota! >= 7 ? '#F1C40F' : '#E74C3C';
              return (
                <div key={p.id} className="item">
                  <div className="cresce">
                    <div className="linha" style={{ gap: 8, flexWrap: 'wrap' }}>
                      <span className="titulo">{p.cliente_nome}</span>
                      {respondida ? (
                        <Chip cor="ok">Nota {p.nota} / 10</Chip>
                      ) : (
                        <Chip cor="atencao">Aguardando Resposta</Chip>
                      )}
                    </div>
                    {p.comentario && (
                      <p className="pequeno" style={{ marginTop: 4, fontStyle: 'italic', color: 'var(--texto)' }}>
                        "{p.comentario}"
                      </p>
                    )}
                    <div className="pequeno secundario" style={{ marginTop: 2 }}>
                      Enviado em {data(p.criado_em)}
                      {p.respondido_em && ` • Respondido em ${data(p.respondido_em)}`}
                    </div>
                  </div>

                  <div className="linha" style={{ gap: 8 }}>
                    <Botao onClick={() => enviarWhats(p)}>
                      <Send size={14} /> WhatsApp
                    </Botao>
                    <BotaoIcone rotulo="Copiar link" onClick={() => copiarLink(p)}>
                      <Copy size={15} />
                    </BotaoIcone>
                    <BotaoIcone rotulo="Abrir link" onClick={() => window.open(`/nps/${p.token}`, '_blank')}>
                      <ExternalLink size={15} />
                    </BotaoIcone>
                    <BotaoIcone rotulo="Excluir" onClick={() => { if (confirm('Excluir esta pesquisa?')) excluir(p.id); }}>
                      <Trash2 size={15} />
                    </BotaoIcone>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Modal Criar Pesquisa */}
      <Modal titulo="Enviar Pesquisa NPS para Cliente" aberto={formAberto} aoFechar={() => setFormAberto(false)}
        rodape={<Botao variante="primario" onClick={criarPesquisa}><CheckCircle2 size={15} /> Gerar Link de Pesquisa</Botao>}>
        <div className="coluna" style={{ gap: 14 }}>
          <Campo rotulo="Selecione o Cliente *">
            <select className="entrada" value={clienteId} onChange={e => setClienteId(e.target.value)}>
              <option value="">Selecionar cliente...</option>
              {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </Campo>
          <div className="vidro-painel" style={{ padding: '12px 14px', borderRadius: 14 }}>
            <p className="pequeno secundario" style={{ margin: 0 }}>
              Um link seguro exclusivo será criado. O cliente pode responder pelo próprio celular dando uma nota de 0 a 10 e deixando um comentário opcional. O resultado cairá na hora aqui no seu painel!
            </p>
          </div>
        </div>
      </Modal>
    </>
  );
}
