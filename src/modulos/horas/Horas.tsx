import { useState, useMemo, useEffect } from 'react';
import { Clock, Play, Square, Plus, Trash2, Calendar, User, DollarSign, RefreshCw } from 'lucide-react';
import { Botao, CabecalhoTela, Campo, Card, Chip, Modal, Vazio, useAvisar } from '../../componentes/ui';
import { useConfig, useLista } from '../../lib/hooks';
import { data, hoje, moeda } from '../../lib/formato';
import { novoId } from '../../lib/ids';
import { supabase } from '../../lib/supabase';
import type { Cliente } from '../../lib/tipos';

export interface RegistroHora {
  id: string;
  cliente_id: string | null;
  cliente_nome: string;
  descricao: string;
  data: string; // YYYY-MM-DD
  minutos: number;
  tipo: 'cronometro' | 'manual';
  criado_em: string;
}

const STORAGE_KEY = 'atlas_horas';
const STORAGE_CRONO = 'atlas_cronometro_inicio';
const STORAGE_CRONO_DESC = 'atlas_cronometro_desc';
const STORAGE_CRONO_CLI = 'atlas_cronometro_cli';

function carregarLocal(): RegistroHora[] {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch { return []; }
}
function salvarStorage(l: RegistroHora[]) { localStorage.setItem(STORAGE_KEY, JSON.stringify(l)); }

function formatarTempo(segundos: number): string {
  const h = Math.floor(segundos / 3600);
  const m = Math.floor((segundos % 3600) / 60);
  const s = segundos % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function Horas() {
  const [registros, setRegistros] = useState<RegistroHora[]>(carregarLocal);
  const [sincronizando, setSincronizando] = useState(false);
  const clientes = useLista<Cliente>('clientes') ?? [];
  const cfg = useConfig();
  const avisar = useAvisar();

  const valorHora = cfg?.valor_hora || 50;

  const carregarNuvemHoras = async () => {
    setSincronizando(true);
    try {
      const { data: dados, error } = await supabase
        .from('registros_horas')
        .select('*')
        .order('criado_em', { ascending: false });

      if (dados && !error && dados.length > 0) {
        const mapeados: RegistroHora[] = dados.map((r: any) => ({
          id: r.id,
          cliente_id: r.cliente_id,
          cliente_nome: r.cliente_nome || 'Geral / Agência',
          descricao: r.descricao || 'Atividade',
          data: r.data || (r.inicio ? r.inicio.slice(0, 10) : hoje()),
          minutos: Number(r.minutos) || 0,
          tipo: r.origem === 'cronometro' ? 'cronometro' : 'manual',
          criado_em: r.criado_em
        }));
        setRegistros(mapeados);
        salvarStorage(mapeados);
      }
    } catch (err) {
      console.warn('Erro ao carregar registros de horas do Supabase:', err);
    } finally {
      setSincronizando(false);
    }
  };

  useEffect(() => {
    carregarNuvemHoras();
  }, []);

  const salvarNoSupabase = async (r: RegistroHora) => {
    try {
      await supabase.from('registros_horas').upsert({
        id: r.id,
        cliente_id: r.cliente_id || null,
        cliente_nome: r.cliente_nome,
        descricao: r.descricao,
        data: r.data,
        inicio: `${r.data}T09:00:00-03:00`,
        minutos: r.minutos,
        origem: r.tipo,
        criado_em: r.criado_em,
        atualizado_em: new Date().toISOString()
      });
    } catch (err) {
      console.warn('Erro ao salvar hora no Supabase:', err);
    }
  };

  // Estado do Cronômetro Global
  const [cronoAtivo, setCronoAtivo] = useState(() => !!localStorage.getItem(STORAGE_CRONO));
  const [tempoSegundos, setTempoSegundos] = useState(() => {
    const ini = localStorage.getItem(STORAGE_CRONO);
    if (!ini) return 0;
    return Math.max(0, Math.floor((Date.now() - new Date(ini).getTime()) / 1000));
  });
  const [cronoDesc, setCronoDesc] = useState(() => localStorage.getItem(STORAGE_CRONO_DESC) || '');
  const [cronoCli, setCronoCli] = useState(() => localStorage.getItem(STORAGE_CRONO_CLI) || '');

  // Modal Manual
  const [formAberto, setFormAberto] = useState(false);
  const [form, setForm] = useState({
    cliente_id: '',
    descricao: '',
    data: hoje(),
    horas: '1',
    minutos: '0',
  });

  // Filtros
  const [filtroCliente, setFiltroCliente] = useState('');
  const [filtroMes, setFiltroMes] = useState(hoje().slice(0, 7));

  useEffect(() => {
    let timer: any = null;
    if (cronoAtivo) {
      timer = setInterval(() => {
        const ini = localStorage.getItem(STORAGE_CRONO);
        if (ini) {
          setTempoSegundos(Math.max(0, Math.floor((Date.now() - new Date(ini).getTime()) / 1000)));
        }
      }, 1000);
    }
    return () => { if (timer) clearInterval(timer); };
  }, [cronoAtivo]);

  const iniciarCronometro = () => {
    const agora = new Date().toISOString();
    localStorage.setItem(STORAGE_CRONO, agora);
    localStorage.setItem(STORAGE_CRONO_DESC, cronoDesc);
    localStorage.setItem(STORAGE_CRONO_CLI, cronoCli);
    setCronoAtivo(true);
    setTempoSegundos(0);
    avisar('Cronômetro iniciado!');
  };

  const pararCronometro = async () => {
    const minutos = Math.max(1, Math.round(tempoSegundos / 60));
    const cli = clientes.find(c => c.id === cronoCli);
    const novo: RegistroHora = {
      id: novoId(),
      cliente_id: cronoCli || null,
      cliente_nome: cli?.nome || 'Geral / Agência',
      descricao: cronoDesc.trim() || 'Atividade geral',
      data: hoje(),
      minutos,
      tipo: 'cronometro',
      criado_em: new Date().toISOString(),
    };

    const atual = [novo, ...registros];
    setRegistros(atual);
    salvarStorage(atual);
    await salvarNoSupabase(novo);

    localStorage.removeItem(STORAGE_CRONO);
    localStorage.removeItem(STORAGE_CRONO_DESC);
    localStorage.removeItem(STORAGE_CRONO_CLI);
    setCronoAtivo(false);
    setTempoSegundos(0);
    setCronoDesc('');
    setCronoCli('');
    avisar(`Tempo salvo e sincronizado: ${minutos} minutos registrados!`);
  };

  const salvarManual = async () => {
    const totalMin = (Number(form.horas) || 0) * 60 + (Number(form.minutos) || 0);
    if (totalMin <= 0) {
      avisar('Informe uma duração válida.');
      return;
    }
    const cli = clientes.find(c => c.id === form.cliente_id);
    const novo: RegistroHora = {
      id: novoId(),
      cliente_id: form.cliente_id || null,
      cliente_nome: cli?.nome || 'Geral / Agência',
      descricao: form.descricao.trim() || 'Trabalho realizado',
      data: form.data,
      minutos: totalMin,
      tipo: 'manual',
      criado_em: new Date().toISOString(),
    };

    const atual = [novo, ...registros];
    setRegistros(atual);
    salvarStorage(atual);
    await salvarNoSupabase(novo);

    setFormAberto(false);
    setForm({ cliente_id: '', descricao: '', data: hoje(), horas: '1', minutos: '0' });
    avisar('Registro de horas salvo e sincronizado na Nuvem!');
  };

  const excluir = async (id: string) => {
    if (confirm('Excluir este apontamento de horas?')) {
      const atual = registros.filter(r => r.id !== id);
      setRegistros(atual);
      salvarStorage(atual);
      try {
        await supabase.from('registros_horas').delete().eq('id', id);
      } catch {}
      avisar('Apontamento removido.');
    }
  };

  const registrosFiltrados = useMemo(() => {
    return registros.filter(r => {
      const matchCli = !filtroCliente || r.cliente_id === filtroCliente;
      const matchMes = !filtroMes || r.data.startsWith(filtroMes);
      return matchCli && matchMes;
    });
  }, [registros, filtroCliente, filtroMes]);

  const totalMinutos = registrosFiltrados.reduce((s, r) => s + r.minutos, 0);
  const totalHorasDec = totalMinutos / 60;
  const custoTotal = totalHorasDec * valorHora;

  return (
    <>
      <CabecalhoTela
        titulo="Horas Trabalhadas & Lucro"
        icone={<Clock size={28} strokeWidth={1.6} />}
        subtitulo="Controle de tempo dedicado por cliente sincronizado no Supabase"
        acoes={
          <div className="linha" style={{ gap: 8 }}>
            <Botao onClick={carregarNuvemHoras} carregando={sincronizando} icone={RefreshCw}>
              Atualizar
            </Botao>
            <Botao variante="primario" onClick={() => setFormAberto(true)}>
              <Plus size={16} /> Lançar Horas Manual
            </Botao>
          </div>
        }
      />

      {/* CRONÔMETRO GLOBAL */}
      <div style={{ marginBottom: 18 }}>
        <Card titulo="⏱️ Cronômetro em Tempo Real (Continua mesmo se fechar o app)">
          <div className="grade grade-3 igual" style={{ alignItems: 'center' }}>
            <div style={{ textAlign: 'center' }}>
              <span className="num" style={{ fontSize: 38, fontWeight: 300, fontFamily: 'monospace' }}>
                {formatarTempo(tempoSegundos)}
              </span>
              <p className="pequeno secundario" style={{ marginTop: 4 }}>
                {cronoAtivo ? '🟢 Contando tempo...' : '⚪ Cronômetro parado'}
              </p>
            </div>
            <div className="coluna" style={{ gap: 8 }}>
              <select
                className="entrada"
                value={cronoCli}
                disabled={cronoAtivo}
                onChange={e => { setCronoCli(e.target.value); localStorage.setItem(STORAGE_CRONO_CLI, e.target.value); }}
              >
                <option value="">Cliente (opcional)</option>
                {clientes.filter(c => c.status === 'ativo').map(c => (
                  <option key={c.id} value={c.id}>{c.nome}</option>
                ))}
              </select>
              <input
                className="entrada"
                placeholder="O que você está fazendo agora?"
                value={cronoDesc}
                disabled={cronoAtivo}
                onChange={e => { setCronoDesc(e.target.value); localStorage.setItem(STORAGE_CRONO_DESC, e.target.value); }}
              />
            </div>
            <div style={{ textAlign: 'center' }}>
              {cronoAtivo ? (
                <Botao variante="perigo" onClick={pararCronometro} estilo={{ width: '100%', padding: '14px', fontSize: 16 }}>
                  <Square size={16} /> Parar e Salvar
                </Botao>
              ) : (
                <Botao variante="primario" onClick={iniciarCronometro} estilo={{ width: '100%', padding: '14px', fontSize: 16 }}>
                  <Play size={16} /> Iniciar Cronômetro
                </Botao>
              )}
            </div>
          </div>
        </Card>
      </div>

      {/* Resumo Financeiro */}
      <div className="grade grade-3 igual" style={{ marginBottom: 18 }}>
        <Card>
          <div className="linha" style={{ gap: 10 }}>
            <Clock size={22} className="destaque" />
            <div>
              <p className="pequeno secundario">Tempo Total Dedicado</p>
              <p className="num" style={{ fontSize: 24, fontWeight: 700 }}>
                {Math.floor(totalMinutos / 60)}h {totalMinutos % 60}m
              </p>
            </div>
          </div>
        </Card>
        <Card>
          <div className="linha" style={{ gap: 10 }}>
            <DollarSign size={22} className="positivo" />
            <div>
              <p className="pequeno secundario">Custo Operacional Calculado</p>
              <p className="num" style={{ fontSize: 24, fontWeight: 700 }}>
                {moeda(custoTotal)}
              </p>
              <p className="pequeno secundario" style={{ fontSize: 11 }}>
                (Base: {moeda(valorHora)}/hora configurado)
              </p>
            </div>
          </div>
        </Card>
        <Card>
          <div className="linha" style={{ gap: 10 }}>
            <Calendar size={22} className="secundario" />
            <div>
              <p className="pequeno secundario">Total de Apontamentos</p>
              <p className="num" style={{ fontSize: 24, fontWeight: 700 }}>
                {registrosFiltrados.length}
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* Filtros */}
      <div className="linha" style={{ gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <select className="entrada" value={filtroCliente} onChange={e => setFiltroCliente(e.target.value)} style={{ width: 'auto' }}>
          <option value="">Todos os clientes</option>
          {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
        <input type="month" className="entrada" value={filtroMes} onChange={e => setFiltroMes(e.target.value)} style={{ width: 'auto' }} />
      </div>

      {/* Lista */}
      {registrosFiltrados.length === 0 ? (
        <Vazio texto="Nenhum registro de tempo no período selecionado." acao={<Botao variante="primario" onClick={() => setFormAberto(true)}><Plus size={15} /> Lançar Horas</Botao>} />
      ) : (
        <Card>
          <div className="lista">
            {registrosFiltrados.map(r => (
              <div key={r.id} className="item">
                <div className="cresce">
                  <div className="linha" style={{ gap: 8, flexWrap: 'wrap' }}>
                    <span className="titulo">{r.cliente_nome}</span>
                    <Chip cor={r.tipo === 'cronometro' ? 'destaque' : undefined}>
                      {r.tipo === 'cronometro' ? '⏱️ Cronômetro' : '✍️ Manual'}
                    </Chip>
                  </div>
                  <p className="pequeno" style={{ marginTop: 2 }}>{r.descricao}</p>
                  <div className="pequeno secundario" style={{ marginTop: 2 }}>
                    {data(r.data)} · <strong>{Math.floor(r.minutos / 60)}h {r.minutos % 60}m</strong> ({moeda((r.minutos / 60) * valorHora)})
                  </div>
                </div>
                <Botao onClick={() => excluir(r.id)} style={{ padding: '6px 10px' }}>
                  <Trash2 size={14} />
                </Botao>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Modal Lançamento Manual */}
      <Modal titulo="Lançamento Manual de Horas" aberto={formAberto} aoFechar={() => setFormAberto(false)}
        rodape={<Botao variante="primario" onClick={salvarManual}>Salvar Horas</Botao>}>
        <div className="coluna" style={{ gap: 12 }}>
          <Campo rotulo="Cliente">
            <select className="entrada" value={form.cliente_id} onChange={e => setForm(f => ({ ...f, cliente_id: e.target.value }))}>
              <option value="">Geral / Agência (Sem cliente específico)</option>
              {clientes.filter(c => c.status === 'ativo').map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </Campo>
          <Campo rotulo="Descrição da Atividade *">
            <input className="entrada" placeholder="Ex: Criação de criativos e revisão de métricas" value={form.descricao} onChange={e => setForm(f => ({ ...f, descricao: e.target.value }))} />
          </Campo>
          <Campo rotulo="Data">
            <input type="date" className="entrada" value={form.data} onChange={e => setForm(f => ({ ...f, data: e.target.value }))} />
          </Campo>
          <div className="grade grade-2">
            <Campo rotulo="Horas">
              <input type="number" min="0" max="24" className="entrada" value={form.horas} onChange={e => setForm(f => ({ ...f, horas: e.target.value }))} />
            </Campo>
            <Campo rotulo="Minutos">
              <input type="number" min="0" max="59" step="5" className="entrada" value={form.minutos} onChange={e => setForm(f => ({ ...f, minutos: e.target.value }))} />
            </Campo>
          </div>
        </div>
      </Modal>
    </>
  );
}
