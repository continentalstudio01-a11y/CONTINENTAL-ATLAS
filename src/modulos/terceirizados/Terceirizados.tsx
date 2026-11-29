import { useState, useMemo, useEffect } from 'react';
import { UserCog, Plus, Trash2, CheckCircle2, DollarSign, Phone, Mail, RefreshCw } from 'lucide-react';
import { Botao, CabecalhoTela, Campo, Card, Chip, Modal, Vazio, useAvisar } from '../../componentes/ui';
import { useLista } from '../../lib/hooks';
import { data, hoje, moeda, numero } from '../../lib/formato';
import { novoId } from '../../lib/ids';
import { supabase } from '../../lib/supabase';
import type { Cliente } from '../../lib/tipos';

export interface Prestador {
  id: string;
  nome: string;
  servico: string;
  telefone: string;
  email: string;
  observacoes: string;
  criado_em: string;
}

export interface CustoTerceirizado {
  id: string;
  prestador_id: string;
  prestador_nome: string;
  cliente_id: string | null;
  cliente_nome: string;
  descricao: string;
  valor: number;
  data: string;
  status: 'pendente' | 'pago' | 'reembolsado';
  nota_fiscal: string;
  criado_em: string;
}

const STORAGE_PREST = 'atlas_prestadores';
const STORAGE_CUSTOS = 'atlas_terceirizados';

function carregarPrestadoresLocal(): Prestador[] {
  try { return JSON.parse(localStorage.getItem(STORAGE_PREST) || '[]'); } catch { return []; }
}
function salvarPrestadoresStorage(l: Prestador[]) { localStorage.setItem(STORAGE_PREST, JSON.stringify(l)); }

function carregarCustosLocal(): CustoTerceirizado[] {
  try { return JSON.parse(localStorage.getItem(STORAGE_CUSTOS) || '[]'); } catch { return []; }
}
function salvarCustosStorage(l: CustoTerceirizado[]) { localStorage.setItem(STORAGE_CUSTOS, JSON.stringify(l)); }

export function Terceirizados() {
  const [aba, setAba] = useState<'custos' | 'prestadores'>('custos');
  const [prestadores, setPrestadores] = useState<Prestador[]>(carregarPrestadoresLocal);
  const [custos, setCustos] = useState<CustoTerceirizado[]>(carregarCustosLocal);
  const [sincronizando, setSincronizando] = useState(false);
  const clientes = useLista<Cliente>('clientes') ?? [];
  const avisar = useAvisar();

  const carregarNuvemTerceirizados = async () => {
    setSincronizando(true);
    try {
      const { data: dadosP, error: errP } = await supabase.from('prestadores').select('*').order('criado_em', { ascending: false });
      if (dadosP && !errP && dadosP.length > 0) {
        const mapeadosP: Prestador[] = dadosP.map((p: any) => ({
          id: p.id,
          nome: p.nome,
          servico: p.especialidade || '',
          telefone: p.telefone || '',
          email: '',
          observacoes: p.observacoes || '',
          criado_em: p.criado_em
        }));
        setPrestadores(mapeadosP);
        salvarPrestadoresStorage(mapeadosP);
      }

      const { data: dadosC, error: errC } = await supabase.from('servicos_terceirizados').select('*').order('criado_em', { ascending: false });
      if (dadosC && !errC && dadosC.length > 0) {
        const mapeadosC: CustoTerceirizado[] = dadosC.map((c: any) => ({
          id: c.id,
          prestador_id: c.prestador_id,
          prestador_nome: c.prestador_nome || 'Prestador',
          cliente_id: c.cliente_id,
          cliente_nome: c.cliente_nome || 'Geral / Agência',
          descricao: c.descricao || '',
          valor: Number(c.valor) || 0,
          data: c.vencimento || hoje(),
          status: c.status || 'pendente',
          nota_fiscal: '',
          criado_em: c.criado_em
        }));
        setCustos(mapeadosC);
        salvarCustosStorage(mapeadosC);
      }
    } catch (err) {
      console.warn('Erro ao carregar terceirizados do Supabase:', err);
    } finally {
      setSincronizando(false);
    }
  };

  useEffect(() => {
    carregarNuvemTerceirizados();
  }, []);

  // Modais
  const [formPrestAberto, setFormPrestAberto] = useState(false);
  const [formCustoAberto, setFormCustoAberto] = useState(false);

  const [formP, setFormP] = useState({
    nome: '', servico: '', telefone: '', email: '', observacoes: ''
  });

  const [formC, setFormC] = useState({
    prestador_id: '', cliente_id: '', descricao: '', valor: '', data: hoje(), nota_fiscal: ''
  });

  const salvarP = async (lista: Prestador[], itemModificado?: Prestador) => {
    setPrestadores(lista);
    salvarPrestadoresStorage(lista);
    if (itemModificado) {
      try {
        await supabase.from('prestadores').upsert({
          id: itemModificado.id,
          nome: itemModificado.nome,
          especialidade: itemModificado.servico,
          telefone: itemModificado.telefone,
          observacoes: itemModificado.observacoes,
          criado_em: itemModificado.criado_em,
          atualizado_em: new Date().toISOString()
        });
      } catch (err) {
        console.warn('Erro ao salvar prestador no Supabase:', err);
      }
    }
  };

  const salvarC = async (lista: CustoTerceirizado[], itemModificado?: CustoTerceirizado) => {
    setCustos(lista);
    salvarCustosStorage(lista);
    if (itemModificado) {
      try {
        await supabase.from('servicos_terceirizados').upsert({
          id: itemModificado.id,
          prestador_id: itemModificado.prestador_id,
          prestador_nome: itemModificado.prestador_nome,
          cliente_id: itemModificado.cliente_id || null,
          cliente_nome: itemModificado.cliente_nome,
          descricao: itemModificado.descricao,
          valor: itemModificado.valor,
          vencimento: itemModificado.data,
          status: itemModificado.status,
          criado_em: itemModificado.criado_em,
          atualizado_em: new Date().toISOString()
        });
      } catch (err) {
        console.warn('Erro ao salvar custo no Supabase:', err);
      }
    }
  };

  const criarPrestador = async () => {
    if (!formP.nome.trim()) { avisar('Nome do parceiro é obrigatório.'); return; }
    const novo: Prestador = {
      id: novoId(),
      nome: formP.nome.trim(),
      servico: formP.servico.trim(),
      telefone: formP.telefone.trim(),
      email: formP.email.trim(),
      observacoes: formP.observacoes.trim(),
      criado_em: new Date().toISOString(),
    };
    await salvarP([novo, ...prestadores], novo);
    setFormPrestAberto(false);
    setFormP({ nome: '', servico: '', telefone: '', email: '', observacoes: '' });
    avisar('Prestador cadastrado e sincronizado na Nuvem!');
  };

  const criarCusto = async () => {
    if (!formC.prestador_id || !formC.valor) { avisar('Selecione o prestador e o valor.'); return; }
    const prest = prestadores.find(p => p.id === formC.prestador_id);
    const cli = clientes.find(c => c.id === formC.cliente_id);
    const novo: CustoTerceirizado = {
      id: novoId(),
      prestador_id: formC.prestador_id,
      prestador_nome: prest?.nome || 'Prestador',
      cliente_id: formC.cliente_id || null,
      cliente_nome: cli?.nome || 'Geral / Agência',
      descricao: formC.descricao || 'Serviço terceirizado',
      valor: numero(formC.valor),
      data: formC.data,
      status: 'pendente',
      nota_fiscal: formC.nota_fiscal,
      criado_em: new Date().toISOString(),
    };
    await salvarC([novo, ...custos], novo);
    setFormCustoAberto(false);
    setFormC({ prestador_id: '', cliente_id: '', descricao: '', valor: '', data: hoje(), nota_fiscal: '' });
    avisar('Custo terceirizado registrado e sincronizado!');
  };

  const alternarStatus = async (c: CustoTerceirizado) => {
    const proxStatus: Record<CustoTerceirizado['status'], CustoTerceirizado['status']> = {
      pendente: 'pago',
      pago: 'reembolsado',
      reembolsado: 'pendente'
    };
    const atualizado: CustoTerceirizado = { ...c, status: proxStatus[c.status] };
    const upd = custos.map(x => x.id === c.id ? atualizado : x);
    await salvarC(upd, atualizado);
    avisar(`Status alterado para ${proxStatus[c.status]}`);
  };

  const excluirPrestador = async (id: string) => {
    if (confirm('Excluir este prestador?')) {
      salvarP(prestadores.filter(p => p.id !== id));
      try {
        await supabase.from('prestadores').delete().eq('id', id);
      } catch {}
      avisar('Prestador removido.');
    }
  };

  const excluirCusto = async (id: string) => {
    if (confirm('Excluir este custo?')) {
      salvarC(custos.filter(c => c.id !== id));
      try {
        await supabase.from('servicos_terceirizados').delete().eq('id', id);
      } catch {}
      avisar('Custo removido.');
    }
  };

  const totalCustosMes = custos.filter(c => c.data.startsWith(hoje().slice(0, 7))).reduce((s, c) => s + c.valor, 0);

  return (
    <>
      <CabecalhoTela
        titulo="Terceirizados & Parceiros"
        icone={<UserCog size={28} strokeWidth={1.6} />}
        subtitulo="Cadastro de designers, desenvolvedores, editores e custos diretos sincronizados no Supabase"
        acoes={
          <div className="linha" style={{ gap: 8 }}>
            <Botao onClick={carregarNuvemTerceirizados} carregando={sincronizando} icone={RefreshCw}>
              Atualizar
            </Botao>
            {aba === 'custos' ? (
              <Botao variante="primario" onClick={() => setFormCustoAberto(true)}>
                <Plus size={16} /> Lançar Custo
              </Botao>
            ) : (
              <Botao variante="primario" onClick={() => setFormPrestAberto(true)}>
                <Plus size={16} /> Novo Prestador
              </Botao>
            )}
          </div>
        }
      />

      <div className="abas vidro-pilula" style={{ marginBottom: 16, width: 'fit-content' }}>
        <button type="button" className={`aba ${aba === 'custos' ? 'ativa' : ''}`} onClick={() => setAba('custos')}>
          Custos por Cliente ({custos.length})
        </button>
        <button type="button" className={`aba ${aba === 'prestadores' ? 'ativa' : ''}`} onClick={() => setAba('prestadores')}>
          Prestadores Parceiros ({prestadores.length})
        </button>
      </div>

      {aba === 'custos' && (
        <>
          <div className="grade grade-3 igual" style={{ marginBottom: 18 }}>
            <div className="vidro-painel" style={{ padding: '14px 16px', borderRadius: 14 }}>
              <span className="pequeno secundario">Custos Terceirizados (Mês)</span>
              <p className="num negativo" style={{ fontSize: 26, fontWeight: 300, marginTop: 4 }}>
                {moeda(totalCustosMes)}
              </p>
              <span className="pequeno secundario">Deduzido no lucro real dos clientes</span>
            </div>
            <div className="vidro-painel" style={{ padding: '14px 16px', borderRadius: 14 }}>
              <span className="pequeno secundario">Pendentes de Pagamento</span>
              <p className="num" style={{ fontSize: 26, fontWeight: 300, marginTop: 4 }}>
                {custos.filter(c => c.status === 'pendente').length}
              </p>
              <span className="pequeno secundario">Contas a pagar da agência</span>
            </div>
            <div className="vidro-painel" style={{ padding: '14px 16px', borderRadius: 14 }}>
              <span className="pequeno secundario">Parceiros Cadastrados</span>
              <p className="num" style={{ fontSize: 26, fontWeight: 300, marginTop: 4 }}>
                {prestadores.length}
              </p>
              <span className="pequeno secundario">Designers, devs, copywriters</span>
            </div>
          </div>

          {custos.length === 0 ? (
            <Vazio texto="Nenhum custo terceirizado registrado." acao={<Botao variante="primario" onClick={() => setFormCustoAberto(true)}><Plus size={15} /> Lançar Custo</Botao>} />
          ) : (
            <Card>
              <div className="lista">
                {custos.map(c => (
                  <div key={c.id} className="item" style={{ cursor: 'default' }}>
                    <div className="cresce">
                      <div className="linha" style={{ gap: 8, marginBottom: 4 }}>
                        <span className="titulo">{c.descricao}</span>
                        <Chip cor={c.status === 'pago' ? 'ok' : c.status === 'pendente' ? 'atencao' : 'destaque'}>
                          {c.status.toUpperCase()}
                        </Chip>
                      </div>
                      <div className="pequeno secundario">
                        Parceiro: <strong>{c.prestador_nome}</strong> · Cliente: <strong>{c.cliente_nome}</strong> · Data: {data(c.data)}
                      </div>
                    </div>
                    <div className="linha" style={{ gap: 12 }}>
                      <span className="num" style={{ fontSize: 16, fontWeight: 600 }}>{moeda(c.valor)}</span>
                      <Botao onClick={() => alternarStatus(c)} style={{ padding: '6px 10px', fontSize: 12 }}>
                        Mudar Status
                      </Botao>
                      <Botao onClick={() => excluirCusto(c.id)} style={{ padding: '6px 10px' }}>
                        <Trash2 size={14} />
                      </Botao>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}

      {aba === 'prestadores' && (
        <>
          {prestadores.length === 0 ? (
            <Vazio texto="Nenhum prestador parceiro cadastrado." acao={<Botao variante="primario" onClick={() => setFormPrestAberto(true)}><Plus size={15} /> Novo Prestador</Botao>} />
          ) : (
            <div className="grade grade-3 igual">
              {prestadores.map(p => (
                <Card key={p.id}>
                  <div className="linha entre" style={{ marginBottom: 8 }}>
                    <span className="titulo" style={{ fontSize: 16 }}>{p.nome}</span>
                    <Botao onClick={() => excluirPrestador(p.id)} style={{ padding: '4px 8px' }}>
                      <Trash2 size={13} />
                    </Botao>
                  </div>
                  <Chip cor="destaque" estilo={{ marginBottom: 10 }}>{p.servico || 'Parceiro Geral'}</Chip>
                  <div className="coluna" style={{ gap: 4, fontSize: 13 }}>
                    {p.telefone && <span className="secundario">📱 {p.telefone}</span>}
                    {p.email && <span className="secundario">✉️ {p.email}</span>}
                    {p.observacoes && <p className="pequeno" style={{ marginTop: 6, fontStyle: 'italic' }}>{p.observacoes}</p>}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {/* Modal Criar Prestador */}
      <Modal titulo="Novo Prestador Parceiro" aberto={formPrestAberto} aoFechar={() => setFormPrestAberto(false)}
        rodape={<Botao variante="primario" onClick={criarPrestador}>Salvar Parceiro</Botao>}>
        <div className="coluna" style={{ gap: 12 }}>
          <Campo rotulo="Nome do Parceiro *">
            <input className="entrada" placeholder="Ex: Lucas Designer, Agência 3D..." value={formP.nome} onChange={e => setFormP(f => ({ ...f, nome: e.target.value }))} />
          </Campo>
          <Campo rotulo="Especialidade / Serviço">
            <input className="entrada" placeholder="Ex: Design de Criativos, Edição de Reels, Dev Web..." value={formP.servico} onChange={e => setFormP(f => ({ ...f, servico: e.target.value }))} />
          </Campo>
          <div className="grade grade-2">
            <Campo rotulo="WhatsApp / Telefone">
              <input className="entrada" placeholder="(00) 00000-0000" value={formP.telefone} onChange={e => setFormP(f => ({ ...f, telefone: e.target.value }))} />
            </Campo>
            <Campo rotulo="E-mail">
              <input className="entrada" placeholder="parceiro@email.com" value={formP.email} onChange={e => setFormP(f => ({ ...f, email: e.target.value }))} />
            </Campo>
          </div>
          <Campo rotulo="Observações (Chave Pix, dados bancários, etc)">
            <input className="entrada" placeholder="Ex: Pix CNPJ 00.000... / Banco Nubank" value={formP.observacoes} onChange={e => setFormP(f => ({ ...f, observacoes: e.target.value }))} />
          </Campo>
        </div>
      </Modal>

      {/* Modal Criar Custo */}
      <Modal titulo="Lançar Custo com Parceiro Terceirizado" aberto={formCustoAberto} aoFechar={() => setFormCustoAberto(false)}
        rodape={<Botao variante="primario" onClick={criarCusto}>Registrar Custo</Botao>}>
        <div className="coluna" style={{ gap: 12 }}>
          <Campo rotulo="Prestador / Parceiro *">
            <select className="entrada" value={formC.prestador_id} onChange={e => setFormC(f => ({ ...f, prestador_id: e.target.value }))}>
              <option value="">Selecionar prestador...</option>
              {prestadores.map(p => <option key={p.id} value={p.id}>{p.nome} ({p.servico})</option>)}
            </select>
          </Campo>
          <Campo rotulo="Cliente Relacionado (Para cálculo de lucro real)">
            <select className="entrada" value={formC.cliente_id} onChange={e => setFormC(f => ({ ...f, cliente_id: e.target.value }))}>
              <option value="">Geral / Agência (Sem cliente específico)</option>
              {clientes.filter(c => c.status === 'ativo').map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </Campo>
          <Campo rotulo="Descrição do Serviço Realizado *">
            <input className="entrada" placeholder="Ex: Criação de 10 carrosséis para campanha de Black Friday" value={formC.descricao} onChange={e => setFormC(f => ({ ...f, descricao: e.target.value }))} />
          </Campo>
          <div className="grade grade-2">
            <Campo rotulo="Valor Cobrado (R$) *">
              <input className="entrada" placeholder="Ex: 350,00" value={formC.valor} onChange={e => setFormC(f => ({ ...f, valor: e.target.value }))} />
            </Campo>
            <Campo rotulo="Data">
              <input type="date" className="entrada" value={formC.data} onChange={e => setFormC(f => ({ ...f, data: e.target.value }))} />
            </Campo>
          </div>
        </div>
      </Modal>
    </>
  );
}
