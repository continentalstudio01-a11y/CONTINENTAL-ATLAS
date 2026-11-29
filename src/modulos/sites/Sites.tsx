import { useState, useMemo, useEffect } from 'react';
import { Globe, Plus, Trash2, ChevronRight, CheckCircle2, Clock, ExternalLink, RefreshCw } from 'lucide-react';
import { Botao, BotaoIcone, CabecalhoTela, Campo, Card, Chip, Modal, Vazio, useAvisar, Barra } from '../../componentes/ui';
import { useLista } from '../../lib/hooks';
import { data, hoje, moeda, numero } from '../../lib/formato';
import { novoId } from '../../lib/ids';
import { supabase } from '../../lib/supabase';
import type { Cliente } from '../../lib/tipos';

interface ProjetoSite {
  id: string;
  cliente_id: string;
  cliente_nome: string;
  nome: string;
  tipo: 'site' | 'landing';
  etapa: 'briefing' | 'wireframe' | 'design' | 'desenvolvimento' | 'revisao' | 'publicado';
  limite_revisoes: number;
  revisoes_usadas: number;
  prazo: string | null;
  link_homologacao: string;
  link_publicado: string;
  observacoes: string;
  criado_em: string;
  atualizado_em: string;
}

interface DominioHospedagem {
  id: string;
  cliente_id: string;
  cliente_nome: string;
  dominio: string;
  registrador: string;
  hospedagem: string;
  vence_dominio: string | null;
  vence_hospedagem: string | null;
  quem_paga: 'cliente' | 'continental';
  valor_anual: number;
  observacoes: string;
}

const ETAPAS_PROJETO: { id: ProjetoSite['etapa']; rotulo: string }[] = [
  { id: 'briefing', rotulo: 'Briefing' },
  { id: 'wireframe', rotulo: 'Wireframe / Estrutura' },
  { id: 'design', rotulo: 'Design Visual' },
  { id: 'desenvolvimento', rotulo: 'Desenvolvimento' },
  { id: 'revisao', rotulo: 'Revisão com Cliente' },
  { id: 'publicado', rotulo: 'Publicado no Ar' },
];

function carregarProjetosLocal(): ProjetoSite[] {
  try { return JSON.parse(localStorage.getItem('atlas_sites_projetos') || '[]'); } catch { return []; }
}
function salvarProjetosStorage(l: ProjetoSite[]) { localStorage.setItem('atlas_sites_projetos', JSON.stringify(l)); }

function carregarDominiosLocal(): DominioHospedagem[] {
  try { return JSON.parse(localStorage.getItem('atlas_sites_dominios') || '[]'); } catch { return []; }
}
function salvarDominiosStorage(l: DominioHospedagem[]) { localStorage.setItem('atlas_sites_dominios', JSON.stringify(l)); }

export function Sites() {
  const [aba, setAba] = useState<'projetos' | 'dominios'>('projetos');
  const [projetos, setProjetos] = useState<ProjetoSite[]>(carregarProjetosLocal);
  const [dominios, setDominios] = useState<DominioHospedagem[]>(carregarDominiosLocal);
  const [sincronizando, setSincronizando] = useState(false);
  const clientes = useLista<Cliente>('clientes') ?? [];
  const avisar = useAvisar();

  const carregarNuvemSites = async () => {
    setSincronizando(true);
    try {
      const { data: dadosP, error: errP } = await supabase.from('projetos_site').select('*').order('criado_em', { ascending: false });
      if (dadosP && !errP && dadosP.length > 0) {
        const mapeadosP: ProjetoSite[] = dadosP.map((p: any) => ({
          id: p.id,
          cliente_id: p.cliente_id,
          cliente_nome: p.cliente_nome || 'Cliente',
          nome: p.nome,
          tipo: p.tipo || 'landing',
          etapa: (p.etapa_atual as ProjetoSite['etapa']) || 'briefing',
          limite_revisoes: Number(p.limite_revisoes) || 3,
          revisoes_usadas: Number(p.revisoes_usadas) || 0,
          prazo: p.prazo,
          link_homologacao: '',
          link_publicado: '',
          observacoes: '',
          criado_em: p.criado_em,
          atualizado_em: p.atualizado_em || p.criado_em
        }));
        setProjetos(mapeadosP);
        salvarProjetosStorage(mapeadosP);
      }

      const { data: dadosD, error: errD } = await supabase.from('dominios').select('*').order('criado_em', { ascending: false });
      if (dadosD && !errD && dadosD.length > 0) {
        const mapeadosD: DominioHospedagem[] = dadosD.map((d: any) => ({
          id: d.id,
          cliente_id: d.cliente_id,
          cliente_nome: d.cliente_nome || 'Cliente',
          dominio: d.dominio,
          registrador: d.registrador || 'Registro.br',
          hospedagem: d.hospedagem || 'Hostinger',
          vence_dominio: d.vence_dominio,
          vence_hospedagem: d.vence_hospedagem,
          quem_paga: d.quem_paga || 'cliente',
          valor_anual: Number(d.valor) || 0,
          observacoes: d.observacoes || ''
        }));
        setDominios(mapeadosD);
        salvarDominiosStorage(mapeadosD);
      }
    } catch (err) {
      console.warn('Erro ao carregar sites do Supabase:', err);
    } finally {
      setSincronizando(false);
    }
  };

  useEffect(() => {
    carregarNuvemSites();
  }, []);

  const [formProjAberto, setFormProjAberto] = useState(false);
  const [formDomAberto, setFormDomAberto] = useState(false);
  const [detalhesProj, setDetalhesProj] = useState<ProjetoSite | null>(null);

  const [formP, setFormP] = useState({
    cliente_id: '', nome: '', tipo: 'landing' as ProjetoSite['tipo'],
    etapa: 'briefing' as ProjetoSite['etapa'], limite_revisoes: 3,
    prazo: '', link_homologacao: '', link_publicado: '', observacoes: ''
  });

  const [formD, setFormD] = useState({
    cliente_id: '', dominio: '', registrador: 'Registro.br',
    hospedagem: 'Hostinger', vence_dominio: '', vence_hospedagem: '',
    quem_paga: 'cliente' as DominioHospedagem['quem_paga'], valor_anual: '', observacoes: ''
  });

  const salvarP = async (lista: ProjetoSite[], itemModificado?: ProjetoSite) => {
    setProjetos(lista);
    salvarProjetosStorage(lista);
    if (itemModificado) {
      try {
        await supabase.from('projetos_site').upsert({
          id: itemModificado.id,
          cliente_id: itemModificado.cliente_id,
          cliente_nome: itemModificado.cliente_nome,
          nome: itemModificado.nome,
          tipo: itemModificado.tipo,
          etapa_atual: itemModificado.etapa,
          limite_revisoes: itemModificado.limite_revisoes,
          revisoes_usadas: itemModificado.revisoes_usadas,
          prazo: itemModificado.prazo || null,
          status: itemModificado.etapa === 'publicado' ? 'entregue' : 'andamento',
          criado_em: itemModificado.criado_em,
          atualizado_em: itemModificado.atualizado_em
        });
      } catch (err) {
        console.warn('Erro ao salvar projeto no Supabase:', err);
      }
    }
  };

  const salvarD = async (lista: DominioHospedagem[], itemModificado?: DominioHospedagem) => {
    setDominios(lista);
    salvarDominiosStorage(lista);
    if (itemModificado) {
      try {
        await supabase.from('dominios').upsert({
          id: itemModificado.id,
          cliente_id: itemModificado.cliente_id,
          cliente_nome: itemModificado.cliente_nome,
          dominio: itemModificado.dominio,
          registrador: itemModificado.registrador,
          hospedagem: itemModificado.hospedagem,
          vence_dominio: itemModificado.vence_dominio || null,
          vence_hospedagem: itemModificado.vence_hospedagem || null,
          quem_paga: itemModificado.quem_paga,
          valor: itemModificado.valor_anual,
          observacoes: itemModificado.observacoes,
          atualizado_em: new Date().toISOString()
        });
      } catch (err) {
        console.warn('Erro ao salvar domínio no Supabase:', err);
      }
    }
  };

  const criarProjeto = async () => {
    if (!formP.cliente_id || !formP.nome.trim()) { avisar('Selecione o cliente e informe o nome do site.'); return; }
    const cli = clientes.find(c => c.id === formP.cliente_id);
    const agora = new Date().toISOString();
    const novo: ProjetoSite = {
      id: novoId(), cliente_id: formP.cliente_id, cliente_nome: cli?.nome ?? '',
      nome: formP.nome, tipo: formP.tipo, etapa: formP.etapa,
      limite_revisoes: Number(formP.limite_revisoes) || 3, revisoes_usadas: 0,
      prazo: formP.prazo || null, link_homologacao: formP.link_homologacao,
      link_publicado: formP.link_publicado, observacoes: formP.observacoes,
      criado_em: agora, atualizado_em: agora,
    };
    await salvarP([novo, ...projetos], novo);
    setFormProjAberto(false);
    avisar('Projeto de site criado e sincronizado na Nuvem!');
  };

  const criarDominio = async () => {
    if (!formD.cliente_id || !formD.dominio.trim()) { avisar('Selecione o cliente e informe o domínio.'); return; }
    const cli = clientes.find(c => c.id === formD.cliente_id);
    const novo: DominioHospedagem = {
      id: novoId(), cliente_id: formD.cliente_id, cliente_nome: cli?.nome ?? '',
      dominio: formD.dominio.toLowerCase(), registrador: formD.registrador,
      hospedagem: formD.hospedagem, vence_dominio: formD.vence_dominio || null,
      vence_hospedagem: formD.vence_hospedagem || null, quem_paga: formD.quem_paga,
      valor_anual: numero(formD.valor_anual), observacoes: formD.observacoes,
    };
    await salvarD([novo, ...dominios], novo);
    setFormDomAberto(false);
    avisar('Domínio cadastrado e sincronizado na Nuvem!');
  };

  const mudarEtapa = (p: ProjetoSite, etapa: ProjetoSite['etapa']) => {
    const upd = { ...p, etapa, atualizado_em: new Date().toISOString() };
    salvarP(projetos.map(x => x.id === p.id ? upd : x), upd);
    setDetalhesProj(upd);
    avisar(`Etapa alterada para ${ETAPAS_PROJETO.find(e => e.id === etapa)?.rotulo}`);
  };

  const addRevisao = (p: ProjetoSite) => {
    const upd = { ...p, revisoes_usadas: p.revisoes_usadas + 1, atualizado_em: new Date().toISOString() };
    salvarP(projetos.map(x => x.id === p.id ? upd : x), upd);
    setDetalhesProj(upd);
    avisar('Revisão contabilizada');
  };

  const excluirProjeto = async (id: string) => {
    salvarP(projetos.filter(p => p.id !== id));
    try {
      await supabase.from('projetos_site').delete().eq('id', id);
    } catch {}
    setDetalhesProj(null);
    avisar('Projeto excluído');
  };

  const excluirDominio = async (id: string) => {
    salvarD(dominios.filter(d => d.id !== id));
    try {
      await supabase.from('dominios').delete().eq('id', id);
    } catch {}
    avisar('Domínio excluído');
  };

  return (
    <>
      <CabecalhoTela
        titulo="Projetos de Site e Domínios"
        icone={<Globe size={28} strokeWidth={1.6} />}
        subtitulo="Gestão de etapas, revisões e vencimento de domínios sincronizados no Supabase"
        acoes={
          <div className="linha" style={{ gap: 8 }}>
            <Botao onClick={carregarNuvemSites} carregando={sincronizando} icone={RefreshCw}>
              Atualizar
            </Botao>
            {aba === 'projetos' ? (
              <Botao variante="primario" onClick={() => setFormProjAberto(true)}>
                <Plus size={17} /> Novo Projeto
              </Botao>
            ) : (
              <Botao variante="primario" onClick={() => setFormDomAberto(true)}>
                <Plus size={17} /> Novo Domínio
              </Botao>
            )}
          </div>
        }
      />

      <div className="abas vidro-pilula" style={{ width: 'fit-content', marginBottom: 16 }}>
        <button type="button" className={`aba ${aba === 'projetos' ? 'ativa' : ''}`} onClick={() => setAba('projetos')}>
          Projetos de Site ({projetos.length})
        </button>
        <button type="button" className={`aba ${aba === 'dominios' ? 'ativa' : ''}`} onClick={() => setAba('dominios')}>
          Domínios e Hospedagem ({dominios.length})
        </button>
      </div>

      {aba === 'projetos' && (
        <>
          {projetos.length === 0 ? (
            <Vazio texto="Nenhum projeto de site cadastrado." acao={<Botao variante="primario" onClick={() => setFormProjAberto(true)}><Plus size={15} /> Novo Projeto</Botao>} />
          ) : (
            <Card>
              <div className="lista">
                {projetos.map(p => (
                  <div key={p.id} className="item" onClick={() => setDetalhesProj(p)} style={{ cursor: 'pointer' }}>
                    <div className="cresce">
                      <div className="linha" style={{ gap: 8 }}>
                        <span className="titulo">{p.nome}</span>
                        <Chip cor={p.etapa === 'publicado' ? 'ok' : 'destaque'}>
                          {ETAPAS_PROJETO.find(e => e.id === p.etapa)?.rotulo}
                        </Chip>
                        <Chip>{p.tipo === 'landing' ? 'Landing Page' : 'Site Institucional'}</Chip>
                      </div>
                      <div className="pequeno secundario">
                        Cliente: {p.cliente_nome} {p.prazo ? ` · Prazo: ${data(p.prazo)}` : ''} · Revisões: {p.revisoes_usadas}/{p.limite_revisoes}
                      </div>
                    </div>
                    <ChevronRight size={18} className="secundario" />
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}

      {aba === 'dominios' && (
        <>
          {dominios.length === 0 ? (
            <Vazio texto="Nenhum domínio cadastrado." acao={<Botao variante="primario" onClick={() => setFormDomAberto(true)}><Plus size={15} /> Cadastrar Domínio</Botao>} />
          ) : (
            <div className="grade grade-2">
              {dominios.map(d => (
                <Card key={d.id} estilo={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="linha entre">
                    <span className="titulo" style={{ fontSize: 16 }}>{d.dominio}</span>
                    <BotaoIcone rotulo="Excluir" onClick={() => excluirDominio(d.id)}><Trash2 size={14} /></BotaoIcone>
                  </div>
                  <div className="linha" style={{ gap: 8, flexWrap: 'wrap' }}>
                    <Chip cor="destaque">{d.registrador}</Chip>
                    <Chip>{d.hospedagem}</Chip>
                    <Chip cor={d.quem_paga === 'continental' ? 'atencao' : undefined}>
                      Paga: {d.quem_paga === 'continental' ? 'Continental' : 'Cliente'}
                    </Chip>
                  </div>
                  <div className="vidro-painel" style={{ padding: '8px 12px', borderRadius: 10 }}>
                    <p className="pequeno">Cliente: <strong>{d.cliente_nome}</strong></p>
                    {d.vence_dominio && <p className="pequeno secundario">Vence domínio: {data(d.vence_dominio)}</p>}
                    {d.vence_hospedagem && <p className="pequeno secundario">Vence hospedagem: {data(d.vence_hospedagem)}</p>}
                    {d.valor_anual > 0 && <p className="pequeno secundario">Custo anual: {moeda(d.valor_anual)}</p>}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {/* Modal Criar Projeto */}
      <Modal titulo="Novo Projeto de Site / Landing Page" aberto={formProjAberto} aoFechar={() => setFormProjAberto(false)}
        rodape={<Botao variante="primario" onClick={criarProjeto}>Criar Projeto</Botao>}>
        <div className="coluna" style={{ gap: 12 }}>
          <Campo rotulo="Cliente *">
            <select className="entrada" value={formP.cliente_id} onChange={e => setFormP(f => ({ ...f, cliente_id: e.target.value }))}>
              <option value="">Selecionar cliente...</option>
              {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </Campo>
          <Campo rotulo="Nome do Projeto / Site *">
            <input className="entrada" placeholder="Ex: Novo Site Dra. Mariana" value={formP.nome} onChange={e => setFormP(f => ({ ...f, nome: e.target.value }))} />
          </Campo>
          <div className="grade grade-2">
            <Campo rotulo="Tipo">
              <select className="entrada" value={formP.tipo} onChange={e => setFormP(f => ({ ...f, tipo: e.target.value as ProjetoSite['tipo'] }))}>
                <option value="landing">Landing Page (Alta Conversão)</option>
                <option value="site">Site Institucional Multi-páginas</option>
              </select>
            </Campo>
            <Campo rotulo="Prazo de Entrega">
              <input type="date" className="entrada" value={formP.prazo} onChange={e => setFormP(f => ({ ...f, prazo: e.target.value }))} />
            </Campo>
          </div>
          <Campo rotulo="Limite de Rodadas de Revisão Gratuitas">
            <input type="number" min="1" max="10" className="entrada" value={formP.limite_revisoes} onChange={e => setFormP(f => ({ ...f, limite_revisoes: Number(e.target.value) }))} />
          </Campo>
          <Campo rotulo="Observações e Requisitos">
            <input className="entrada" placeholder="Ex: Integração com WhatsApp e pixel do Facebook" value={formP.observacoes} onChange={e => setFormP(f => ({ ...f, observacoes: e.target.value }))} />
          </Campo>
        </div>
      </Modal>

      {/* Modal Criar Domínio */}
      <Modal titulo="Cadastrar Domínio e Hospedagem" aberto={formDomAberto} aoFechar={() => setFormDomAberto(false)}
        rodape={<Botao variante="primario" onClick={criarDominio}>Salvar Domínio</Botao>}>
        <div className="coluna" style={{ gap: 12 }}>
          <Campo rotulo="Cliente *">
            <select className="entrada" value={formD.cliente_id} onChange={e => setFormD(f => ({ ...f, cliente_id: e.target.value }))}>
              <option value="">Selecionar cliente...</option>
              {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </Campo>
          <Campo rotulo="Endereço do Domínio *">
            <input className="entrada" placeholder="exemplo.com.br" value={formD.dominio} onChange={e => setFormD(f => ({ ...f, dominio: e.target.value }))} />
          </Campo>
          <div className="grade grade-2">
            <Campo rotulo="Onde está registrado">
              <input className="entrada" placeholder="Registro.br, GoDaddy..." value={formD.registrador} onChange={e => setFormD(f => ({ ...f, registrador: e.target.value }))} />
            </Campo>
            <Campo rotulo="Onde está hospedado">
              <input className="entrada" placeholder="Hostinger, VPS, Cloudflare..." value={formD.hospedagem} onChange={e => setFormD(f => ({ ...f, hospedagem: e.target.value }))} />
            </Campo>
          </div>
          <div className="grade grade-2">
            <Campo rotulo="Vencimento do Domínio">
              <input type="date" className="entrada" value={formD.vence_dominio} onChange={e => setFormD(f => ({ ...f, vence_dominio: e.target.value }))} />
            </Campo>
            <Campo rotulo="Vencimento da Hospedagem">
              <input type="date" className="entrada" value={formD.vence_hospedagem} onChange={e => setFormD(f => ({ ...f, vence_hospedagem: e.target.value }))} />
            </Campo>
          </div>
          <div className="grade grade-2">
            <Campo rotulo="Quem Paga">
              <select className="entrada" value={formD.quem_paga} onChange={e => setFormD(f => ({ ...f, quem_paga: e.target.value as DominioHospedagem['quem_paga'] }))}>
                <option value="cliente">Cliente paga direto</option>
                <option value="continental">Continental paga e repassa</option>
              </select>
            </Campo>
            <Campo rotulo="Valor Anual (R$)">
              <input className="entrada" placeholder="Ex: 80,00" value={formD.valor_anual} onChange={e => setFormD(f => ({ ...f, valor_anual: e.target.value }))} />
            </Campo>
          </div>
        </div>
      </Modal>

      {/* Modal Detalhes do Projeto */}
      <Modal titulo={detalhesProj?.nome ?? ''} aberto={!!detalhesProj} aoFechar={() => setDetalhesProj(null)}>
        {detalhesProj && (
          <div className="coluna" style={{ gap: 16 }}>
            <div className="linha" style={{ gap: 8, flexWrap: 'wrap' }}>
              <Chip cor={detalhesProj.etapa === 'publicado' ? 'ok' : 'destaque'}>
                {ETAPAS_PROJETO.find(e => e.id === detalhesProj.etapa)?.rotulo}
              </Chip>
              <Chip>{detalhesProj.tipo === 'landing' ? 'Landing Page' : 'Site Institucional'}</Chip>
              {detalhesProj.prazo && <span className="secundario pequeno">Prazo: {data(detalhesProj.prazo)}</span>}
            </div>

            {/* Controle de Etapas */}
            <div className="vidro-painel" style={{ padding: '14px 16px', borderRadius: 14 }}>
              <p className="pequeno secundario" style={{ marginBottom: 10, fontWeight: 600 }}>Avançar Etapa do Projeto:</p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 6 }}>
                {ETAPAS_PROJETO.map(e => (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => mudarEtapa(detalhesProj, e.id)}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: detalhesProj.etapa === e.id ? '1px solid var(--marca)' : '1px solid var(--borda)',
                      background: detalhesProj.etapa === e.id ? 'rgba(230, 57, 70, 0.15)' : 'rgba(255,255,255,0.02)',
                      color: detalhesProj.etapa === e.id ? 'var(--marca)' : 'inherit',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    {e.rotulo}
                  </button>
                ))}
              </div>
            </div>

            {/* Revisões */}
            <div className="vidro-painel" style={{ padding: '14px 16px', borderRadius: 14 }}>
              <div className="linha entre">
                <div>
                  <p className="pequeno secundario">Rodadas de Revisão Usadas:</p>
                  <p style={{ fontSize: 18, fontWeight: 700, margin: '4px 0 0' }}>
                    {detalhesProj.revisoes_usadas} de {detalhesProj.limite_revisoes}
                  </p>
                </div>
                <Botao onClick={() => addRevisao(detalhesProj)}>
                  + Contabilizar Revisão
                </Botao>
              </div>
            </div>

            <div className="linha" style={{ gap: 8, marginTop: 8 }}>
              <Botao variante="perigo" onClick={() => { if (confirm('Excluir este projeto?')) excluirProjeto(detalhesProj.id); }}>
                <Trash2 size={14} /> Excluir Projeto
              </Botao>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
