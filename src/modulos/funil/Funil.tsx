import { useState, useMemo, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Filter, Plus, MessageCircle, User, ChevronRight, Clock, Trash2, ArrowRight, Calendar, CalendarPlus, PhoneCall, RefreshCw, Sparkles, Send, Copy, CheckCircle2 } from 'lucide-react';
import { Botao, BotaoIcone, CabecalhoTela, Campo, Card, Chip, Modal, Vazio, AssistenteTexto, useAvisar } from '../../componentes/ui';
import { data, hoje, moeda, numero, somarDias } from '../../lib/formato';
import { novoId } from '../../lib/ids';
import { db } from '../../lib/db';
import { salvar as salvarRepo } from '../../lib/repo';
import { supabase } from '../../lib/supabase';
import type { Lead, LeadInteracao, Evento } from '../../lib/tipos';

const ETAPAS: { id: Lead['etapa']; rotulo: string }[] = [
  { id: 'novo', rotulo: 'Novo Lead' },
  { id: 'contato', rotulo: 'Contato Feito' },
  { id: 'reuniao', rotulo: 'Reunião Marcada' },
  { id: 'proposta', rotulo: 'Proposta Enviada' },
  { id: 'fechado', rotulo: 'Fechado' },
  { id: 'perdido', rotulo: 'Perdido' },
];

const COR_ETAPA: Record<Lead['etapa'], string> = {
  novo: '#59627E', contato: '#4A78B0', reuniao: '#2E8B57',
  proposta: '#C98A1B', fechado: '#2E8B57', perdido: '#B42318',
};

export const LEADS_INICIAIS = (hojeData: string, ontemData: string, amanhaData: string): Lead[] => [
  {
    id: 'd1000000-0000-0000-0000-000000000001',
    nome: 'Dr. Roberto Almeida',
    empresa: 'Clínica Sorriso Prime',
    telefone: '(11) 98765-4321',
    whatsapp: '(11) 98765-4321',
    email: 'contato@sorrisoprime.com.br',
    cidade: 'São Paulo - SP',
    nicho: 'Odontologia / Estética Dental',
    origem: 'Google Maps',
    etapa: 'contato',
    valor_estimado: 2500,
    motivo_perda: null,
    pontuacao: 9,
    chave_externa: null,
    dados_externos: {},
    proximo_contato: `${hojeData}T15:30`,
    observacoes: 'Lead pediu para ligar hoje às 15:30 para alinhar a verba de anúncios no Meta e Google Ads.',
    cliente_id: null,
    criado_em: new Date().toISOString(),
    atualizado_em: new Date().toISOString(),
    excluido: false,
  },
  {
    id: 'd1000000-0000-0000-0000-000000000002',
    nome: 'Mariana Santos',
    empresa: 'Boutique Elegance',
    telefone: '(21) 99887-1122',
    whatsapp: '(21) 99887-1122',
    email: 'mariana@boutiqueelegance.com',
    cidade: 'Rio de Janeiro - RJ',
    nicho: 'Moda Feminina / E-commerce',
    origem: 'Instagram',
    etapa: 'reuniao',
    valor_estimado: 1800,
    motivo_perda: null,
    pontuacao: 8,
    chave_externa: null,
    dados_externos: {},
    proximo_contato: `${ontemData}T11:00`,
    observacoes: 'Pediu retorno com proposta de tráfego pago para catálogo online.',
    cliente_id: null,
    criado_em: new Date().toISOString(),
    atualizado_em: new Date().toISOString(),
    excluido: false,
  },
  {
    id: 'd1000000-0000-0000-0000-000000000003',
    nome: 'Carlos Eduardo',
    empresa: 'Auto Peças & Centro Automotivo Líder',
    telefone: '(31) 97654-3210',
    whatsapp: '(31) 97654-3210',
    email: 'carlos@autolider.com.br',
    cidade: 'Belo Horizonte - MG',
    nicho: 'Automotivo / Serviços',
    origem: 'Indicação',
    etapa: 'novo',
    valor_estimado: 2000,
    motivo_perda: null,
    pontuacao: 7,
    chave_externa: null,
    dados_externos: {},
    proximo_contato: null,
    observacoes: 'Indicado por cliente antigo. Precisa de campanhas para atrair clientes locais para troca de óleo e pneus.',
    cliente_id: null,
    criado_em: new Date().toISOString(),
    atualizado_em: new Date().toISOString(),
    excluido: false,
  },
  {
    id: 'd1000000-0000-0000-0000-000000000004',
    nome: 'Dra. Juliana Mendes',
    empresa: 'Clínica Dermatológica Renova',
    telefone: '(41) 98123-4567',
    whatsapp: '(41) 98123-4567',
    email: 'dra.juliana@renovaderma.com.br',
    cidade: 'Curitiba - PR',
    nicho: 'Dermatologia / Estética',
    origem: 'Site',
    etapa: 'proposta',
    valor_estimado: 3200,
    motivo_perda: null,
    pontuacao: 10,
    chave_externa: null,
    dados_externos: {},
    proximo_contato: `${amanhaData}T14:00`,
    observacoes: 'Proposta de R$ 3.200/mês enviada. Ligar amanhã para colher assinatura do contrato.',
    cliente_id: null,
    criado_em: new Date().toISOString(),
    atualizado_em: new Date().toISOString(),
    excluido: false,
  }
];

const DEMO_ID_MAP: Record<string, string> = {
  'lead-demo-1': 'd1000000-0000-0000-0000-000000000001',
  'lead-demo-2': 'd1000000-0000-0000-0000-000000000002',
  'lead-demo-3': 'd1000000-0000-0000-0000-000000000003',
  'lead-demo-4': 'd1000000-0000-0000-0000-000000000004',
};

function sanitizarId(id?: string | null): string {
  if (!id) return novoId();
  if (DEMO_ID_MAP[id]) return DEMO_ID_MAP[id];
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(id) ? id : novoId();
}

function sanitizarUuidOuNull(id?: string | null): string | null {
  if (!id) return null;
  const limpo = id.trim();
  if (!limpo) return null;
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(limpo) ? limpo : null;
}

function carregarLeads(): Lead[] {
  try {
    const salvos = localStorage.getItem('atlas_leads');
    if (salvos) {
      const lista: Lead[] = JSON.parse(salvos);
      if (Array.isArray(lista) && lista.length > 0) {
        let migrou = false;
        const ajustados = lista.map(l => {
          const idLimpo = sanitizarId(l.id);
          if (idLimpo !== l.id) migrou = true;
          return { ...l, id: idLimpo };
        });
        if (migrou) {
          localStorage.setItem('atlas_leads', JSON.stringify(ajustados));
        }
        return ajustados;
      }
    }
  } catch {}

  // Se não houver leads salvos, inicializa dados ricos para teste imediato
  const hj = hoje();
  const ontem = somarDias(hj, -1);
  const amanha = somarDias(hj, 1);
  const iniciais = LEADS_INICIAIS(hj, ontem, amanha);
  localStorage.setItem('atlas_leads', JSON.stringify(iniciais));
  return iniciais;
}

function salvarLeadsStorage(l: Lead[]) {
  localStorage.setItem('atlas_leads', JSON.stringify(l));
  try {
    window.dispatchEvent(new Event('atlas_leads_updated'));
  } catch {}
}

function carregarInteracoes(): LeadInteracao[] {
  try {
    const dados = JSON.parse(localStorage.getItem('atlas_interacoes') || '[]');
    if (Array.isArray(dados)) {
      return dados.map((i: LeadInteracao) => ({
        ...i,
        id: sanitizarId(i.id),
        lead_id: sanitizarId(i.lead_id)
      }));
    }
    return [];
  } catch {
    return [];
  }
}

function salvarInteracoesStorage(l: LeadInteracao[]) {
  localStorage.setItem('atlas_interacoes', JSON.stringify(l));
}

const LEAD_VAZIO = (): Omit<Lead, 'id' | 'criado_em' | 'atualizado_em' | 'excluido'> => ({
  nome: '', empresa: '', telefone: '', whatsapp: '', email: '', cidade: '', nicho: '',
  origem: 'Outro', etapa: 'novo', valor_estimado: 0, motivo_perda: null, pontuacao: null,
  chave_externa: null, dados_externos: {}, proximo_contato: null, observacoes: '', cliente_id: null,
});

const ORIGENS = ['Google Maps', 'Indicação', 'Instagram', 'Site', 'Anúncios', 'Outro'];

export function Funil() {
  const [leads, setLeads] = useState<Lead[]>(carregarLeads);
  const [interacoes, setInteracoes] = useState<LeadInteracao[]>(carregarInteracoes);
  const [busca, setBusca] = useState('');
  const [sincronizando, setSincronizando] = useState(false);
  const avisar = useAvisar();
  const navigate = useNavigate();

  const carregarNuvemLeads = async () => {
    setSincronizando(true);
    try {
      // 1. Tenta carregar do IndexedDB local primeiro (instantâneo)
      try {
        const locaisIndexedDB = await db.leads.toArray();
        const ativosIndexed = locaisIndexedDB.filter(l => !l.excluido);
        if (ativosIndexed.length > 0) {
          setLeads(ativosIndexed);
          salvarLeadsStorage(ativosIndexed);
        }
        const interacoesIndexed = await db.lead_interacoes.toArray();
        const ativasInteracoes = interacoesIndexed.filter(i => !i.excluido);
        if (ativasInteracoes.length > 0) {
          setInteracoes(ativasInteracoes);
          salvarInteracoesStorage(ativasInteracoes);
        }
      } catch {}

      // 2. Busca os dados mais recentes na nuvem (Supabase)
      const { data: leadsCloud, error: errLeads } = await supabase
        .from('leads')
        .select('*')
        .eq('excluido', false)
        .order('criado_em', { ascending: false });

      if (leadsCloud && !errLeads && leadsCloud.length > 0) {
        const mapeados = leadsCloud as Lead[];
        setLeads(mapeados);
        salvarLeadsStorage(mapeados);
        try {
          await db.leads.bulkPut(mapeados);
        } catch {}
      } else if (!errLeads && leadsCloud && leadsCloud.length === 0) {
        // Se a nuvem está vazia, sincroniza os leads locais para a nuvem
        const locais = carregarLeads();
        if (locais.length > 0) {
          for (const l of locais) {
            await supabase.from('leads').upsert({
              ...l,
              id: sanitizarId(l.id)
            });
            try { await db.leads.put(l); } catch {}
          }
        }
      }

      const { data: interCloud, error: errInter } = await supabase
        .from('lead_interacoes')
        .select('*')
        .eq('excluido', false)
        .order('data', { ascending: false });

      if (interCloud && !errInter && interCloud.length > 0) {
        setInteracoes(interCloud as LeadInteracao[]);
        salvarInteracoesStorage(interCloud as LeadInteracao[]);
        try {
          await db.lead_interacoes.bulkPut(interCloud as LeadInteracao[]);
        } catch {}
      }
    } catch (err) {
      console.warn('Erro ao carregar leads da nuvem:', err);
    } finally {
      setSincronizando(false);
    }
  };

  useEffect(() => {
    carregarNuvemLeads();

    // Sincroniza sempre que a aba ganhar foco (ex: usuário voltou de outro navegador)
    const onFocus = () => { carregarNuvemLeads(); };
    window.addEventListener('focus', onFocus);

    // Canal em tempo real com o Supabase
    const canal = supabase
      .channel('realtime-leads-funil')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'leads' }, () => {
        carregarNuvemLeads();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lead_interacoes' }, () => {
        carregarNuvemLeads();
      })
      .subscribe();

    return () => {
      window.removeEventListener('focus', onFocus);
      supabase.removeChannel(canal);
    };
  }, []);

  const salvar = async (lista: Lead[], itemModificado?: Lead) => {
    setLeads(lista);
    salvarLeadsStorage(lista);
    if (itemModificado) {
      try {
        const payload: Lead = {
          ...itemModificado,
          id: sanitizarId(itemModificado.id),
          cliente_id: sanitizarUuidOuNull(itemModificado.cliente_id)
        };
        // Salva localmente no Dexie (IndexedDB)
        try {
          await db.leads.put(payload);
        } catch {}
        // Envia para o Supabase
        const { error } = await supabase.from('leads').upsert(payload);
        if (error) {
          console.error('Erro ao sincronizar lead com Supabase:', error);
        }
      } catch (err) {
        console.warn('Erro ao sincronizar lead com Supabase:', err);
      }
    }
  };

  const salvarInter = async (lista: LeadInteracao[], itemModificado?: LeadInteracao) => {
    setInteracoes(lista);
    salvarInteracoesStorage(lista);
    if (itemModificado) {
      try {
        const payload: LeadInteracao = {
          ...itemModificado,
          id: sanitizarId(itemModificado.id),
          lead_id: sanitizarId(itemModificado.lead_id)
        };
        // Salva localmente no Dexie
        try {
          await db.lead_interacoes.put(payload);
        } catch {}
        // Envia para o Supabase
        const { error } = await supabase.from('lead_interacoes').upsert(payload);
        if (error) {
          console.error('Erro ao sincronizar interacao com Supabase:', error);
        }
      } catch (err) {
        console.warn('Erro ao sincronizar interacao com Supabase:', err);
      }
    }
  };
  const [formAberto, setFormAberto] = useState<Lead | 'novo' | null>(null);
  const [detalhesId, setDetalhesId] = useState<string | null>(null);
  const [motivo, setMotivo] = useState('');
  const [moverPara, setMoverPara] = useState<{ lead: Lead; etapa: Lead['etapa'] } | null>(null);
  const [novaInteracao, setNovaInteracao] = useState({ tipo: 'nota' as LeadInteracao['tipo'], descricao: '' });
  const [form, setForm] = useState(LEAD_VAZIO());
  const dragging = useRef<string | null>(null);

  // Copilot de Mensagens e Transição para Fechado
  const [copilotLead, setCopilotLead] = useState<Lead | null>(null);
  const [leadFechadoModal, setLeadFechadoModal] = useState<Lead | null>(null);

  // Agendamento de Retorno / Ligar para o Lead
  const [abaVisualizacao, setAbaVisualizacao] = useState<'kanban' | 'retornos'>('kanban');
  const [agendandoRetorno, setAgendandoRetorno] = useState<Lead | null>(null);
  const [leadSelecionadoId, setLeadSelecionadoId] = useState<string>('');
  const [formRetorno, setFormRetorno] = useState({
    data: hoje(),
    hora: '14:00',
    pauta: '',
    inserirNaAgenda: true
  });

  const abrirModalRetorno = (lead?: Lead | null) => {
    if (lead) {
      setAgendandoRetorno(lead);
      setLeadSelecionadoId(lead.id);
    } else {
      setAgendandoRetorno(leads[0] || null);
      setLeadSelecionadoId(leads[0]?.id || '');
    }
    setFormRetorno({
      data: hoje(),
      hora: '14:00',
      pauta: '',
      inserirNaAgenda: true
    });
  };

  const confirmarRetorno = async () => {
    if (!agendandoRetorno) return;
    const lead = agendandoRetorno;
    const dataHora = `${formRetorno.data}T${formRetorno.hora}`;
    const agora = new Date().toISOString();

    const pautaTexto = formRetorno.pauta.trim();
    const updObs = pautaTexto
      ? `${lead.observacoes ? lead.observacoes + '\n' : ''}[Retorno agendado p/ ${data(formRetorno.data)} às ${formRetorno.hora}]: ${pautaTexto}`
      : lead.observacoes;

    const leadAtualizado = {
      ...lead,
      proximo_contato: dataHora,
      etapa: lead.etapa === 'novo' ? ('contato' as const) : lead.etapa,
      observacoes: updObs,
      atualizado_em: agora
    };
    const listaUpd = leads.map(l => l.id === lead.id ? leadAtualizado : l);
    salvar(listaUpd, leadAtualizado);

    const novaInteracao: LeadInteracao = {
      id: novoId(),
      lead_id: sanitizarId(lead.id),
      tipo: 'reuniao',
      descricao: `Retorno/Contato agendado para ${data(formRetorno.data)} às ${formRetorno.hora}. Pauta: ${pautaTexto || 'Sem pauta informada'}`,
      data: agora,
      criado_em: agora,
      atualizado_em: agora,
      excluido: false
    };
    salvarInter([novaInteracao, ...interacoes], novaInteracao);

    if (formRetorno.inserirNaAgenda) {
      const horaNum = Number(formRetorno.hora.slice(0, 2)) || 14;
      const horaFim = String(horaNum + 1).padStart(2, '0') + formRetorno.hora.slice(2);
      const tel = (lead.whatsapp || lead.telefone || '').replace(/\D/g, '');
      await salvarRepo<Evento>('eventos', {
        id: novoId(),
        titulo: `📞 Ligar/Chamar: ${lead.nome} (${lead.empresa || 'Lead'})`,
        tipo: 'reuniao',
        inicio: `${formRetorno.data}T${formRetorno.hora}:00-03:00`,
        fim: `${formRetorno.data}T${horaFim}:00-03:00`,
        dia_inteiro: false,
        local_link: tel ? `https://wa.me/55${tel}` : '',
        descricao: `Retornar contato agendado com o Lead:\n\nNome: ${lead.nome}\nEmpresa: ${lead.empresa || '—'}\nNicho: ${lead.nicho || '—'}\nCidade: ${lead.cidade || '—'}\nWhatsApp: ${lead.whatsapp || lead.telefone || '—'}\n\nPauta / O que falar: ${pautaTexto || 'Retornar contato conforme combinado com o lead'}`,
        cliente_id: null,
        lead_id: lead.id,
        recorrencia: 'nenhuma',
        lembretes: [15, 60],
        automatico: false,
        origem_tabela: 'leads',
        origem_id: lead.id,
        google_event_id: null,
        sync_pendente: true
      });
    }

    setAgendandoRetorno(null);
    avisar(`Retorno agendado para ${data(formRetorno.data)} às ${formRetorno.hora} e registrado na Agenda!`);
  };

  const leadSelecionado = detalhesId ? leads.find(l => l.id === detalhesId) ?? null : null;
  const interacoesLead = leadSelecionado ? interacoes.filter(i => i.lead_id === leadSelecionado.id).sort((a, b) => b.data.localeCompare(a.data)) : [];

  const filtrados = useMemo(() => {
    if (!Array.isArray(leads)) return [];
    const validos = leads.filter(l => l && !l.excluido);
    if (!busca) return validos;
    const b = busca.toLowerCase();
    return validos.filter(l => {
      const n = (l.nome || '').toLowerCase();
      const e = (l.empresa || '').toLowerCase();
      const ni = (l.nicho || '').toLowerCase();
      return n.includes(b) || e.includes(b) || ni.includes(b);
    });
  }, [leads, busca]);

  const abrirNovo = () => { setForm(LEAD_VAZIO()); setFormAberto('novo'); };
  const abrirEditar = (lead: Lead) => { setForm({ ...lead } as typeof form); setFormAberto(lead); };
  const set = (f: keyof typeof form, v: unknown) => setForm(prev => ({ ...prev, [f]: v }));

  const confirmarForm = () => {
    if (!form.nome.trim()) { avisar('Informe o nome do lead.'); return; }
    const agora = new Date().toISOString();
    if (formAberto === 'novo') {
      const novo: Lead = { ...form, id: novoId(), criado_em: agora, atualizado_em: agora, excluido: false };
      salvar([novo, ...leads], novo);
    } else {
      const editado: Lead = { ...(formAberto as Lead), ...form, atualizado_em: agora };
      salvar(leads.map(l => l.id === editado.id ? editado : l), editado);
    }
    setFormAberto(null);
    avisar('Lead salvo e sincronizado na Nuvem!');
  };

  const mover = (lead: Lead, etapa: Lead['etapa']) => {
    if (etapa === 'perdido') { setMoverPara({ lead, etapa }); setMotivo(''); return; }
    const upd: Lead = { ...lead, etapa, atualizado_em: new Date().toISOString() };
    salvar(leads.map(l => l.id === lead.id ? upd : l), upd);
    avisar(`Movido para ${ETAPAS.find(e => e.id === etapa)?.rotulo}`);
    if (etapa === 'fechado') {
      setLeadFechadoModal(upd);
    }
  };

  const confirmarPerda = () => {
    if (!moverPara) return;
    const upd: Lead = { ...moverPara.lead, etapa: 'perdido', motivo_perda: motivo, atualizado_em: new Date().toISOString() };
    salvar(leads.map(l => l.id === moverPara.lead.id ? upd : l), upd);
    setMoverPara(null);
    avisar('Lead marcado como perdido');
  };

  const excluir = async (id: string) => {
    const lead = leads.find(l => l.id === id);
    const upd = lead ? { ...lead, excluido: true, atualizado_em: new Date().toISOString() } : undefined;
    salvar(leads.map(l => l.id === id ? { ...l, excluido: true } : l), upd);
    try {
      await supabase.from('leads').update({ excluido: true, atualizado_em: new Date().toISOString() }).eq('id', sanitizarId(id));
    } catch {}
    setDetalhesId(null);
    avisar('Lead excluído');
  };

  const adicionarInteracao = () => {
    if (!novaInteracao.descricao.trim() || !leadSelecionado) return;
    const agora = new Date().toISOString();
    const nova: LeadInteracao = { id: novoId(), lead_id: sanitizarId(leadSelecionado.id), ...novaInteracao, data: agora, criado_em: agora, atualizado_em: agora, excluido: false };
    salvarInter([nova, ...interacoes], nova);
    setNovaInteracao({ tipo: 'nota', descricao: '' });
    avisar('Interação registrada');
  };

  const converterEmCliente = (lead: Lead) => {
    navigate('/clientes/novo', { state: { fromLead: lead } });
  };

  const whatsapp = (lead: Lead) => {
    const tel = (lead.whatsapp || lead.telefone || '').replace(/\D/g, '');
    if (tel) window.open(`https://wa.me/55${tel}`, '_blank');
    else avisar('Lead sem telefone cadastrado.');
  };

  const getModelosMensagem = (l: Lead) => [
    {
      titulo: 'Primeiro Contato / Apresentação',
      icone: '👋',
      texto: `Olá ${l.nome}, tudo bem? Sou o Lucas da Continental MKT!\n\nVi a atuação da ${l.empresa || 'sua empresa'} no segmento de ${l.nicho || 'mercado'} e identifiquei uma excelente oportunidade para acelerar a captação de clientes qualificados através de anúncios estratégicos no Google e Meta Ads.\n\nTeria 5 minutinhos hoje ou amanhã para trocarmos uma ideia rápida?`
    },
    {
      titulo: 'Confirmação de Reunião Marcada',
      icone: '📅',
      texto: `Olá ${l.nome}! Passando para confirmar nosso alinhamento agendado.\n\nQualquer imprevisto com o horário é só me avisar por aqui. Até breve!`
    },
    {
      titulo: 'Follow-up de Proposta Comercial',
      icone: '📄',
      texto: `Olá ${l.nome}, tudo bem por aí?\n\nConseguiu avaliar a proposta comercial que preparamos para a ${l.empresa || 'sua empresa'}? Ficou alguma dúvida sobre o investimento de ${l.valor_estimado ? moeda(l.valor_estimado) + '/mês' : 'nossos pacotes'} ou os serviços incluídos? Estou à disposição para alinharmos!`
    },
    {
      titulo: 'Quebra de Objeção (Preço / Orçamento)',
      icone: '💡',
      texto: `Oi ${l.nome}, compreendo totalmente!\n\nNosso tráfego pago foi estruturado justamente para se pagar com folga logo nos primeiros 30 dias com as vendas geradas. O que acha de ajustarmos o escopo inicial para caber com folga no orçamento atual da ${l.empresa || 'empresa'}?`
    },
    {
      titulo: 'Reativação de Lead Antigo',
      icone: '🚀',
      texto: `Oi ${l.nome}, tudo bem?\n\nLembrei da ${l.empresa || 'sua empresa'} hoje com uma estratégia nova de anúncios de alta conversão que estamos aplicando no nicho de ${l.nicho || 'serviços'}. Gostaria de dar uma olhada nos resultados?`
    }
  ];

  const dispararMensagemCopilot = (l: Lead, titulo: string, texto: string) => {
    const tel = (l.whatsapp || l.telefone || '').replace(/\D/g, '');
    if (!tel) {
      avisar('Lead não possui telefone/WhatsApp cadastrado.');
      return;
    }
    const url = `https://wa.me/55${tel}?text=${encodeURIComponent(texto)}`;
    window.open(url, '_blank');

    const agora = new Date().toISOString();
    const novaInter: LeadInteracao = {
      id: novoId(),
      lead_id: sanitizarId(l.id),
      tipo: 'whatsapp',
      descricao: `💬 Enviado modelo: "${titulo}" via WhatsApp`,
      data: agora,
      criado_em: agora,
      atualizado_em: agora,
      excluido: false
    };
    salvarInter([novaInter, ...interacoes], novaInter);
    setCopilotLead(null);
    avisar('WhatsApp aberto e interação registrada!');
  };

  // Drag and Drop
  const onDragStart = (id: string) => { dragging.current = id; };
  const onDrop = (etapa: Lead['etapa']) => {
    if (!dragging.current) return;
    const lead = leads.find(l => l.id === dragging.current);
    if (lead) mover(lead, etapa);
    dragging.current = null;
  };

  const leadsComRetorno = useMemo(() => {
    return leads
      .filter(l => !l.excluido && l.proximo_contato)
      .sort((a, b) => (a.proximo_contato ?? '').localeCompare(b.proximo_contato ?? ''));
  }, [leads]);

  return (
    <>
      <CabecalhoTela
        titulo="Funil de Prospecção & Retornos de Leads"
        icone={<Filter size={28} strokeWidth={1.6} />}
        subtitulo="Acompanhe leads, reuniões e datas agendadas para ligar/contatar"
        acoes={
          <div className="linha" style={{ gap: 8 }}>
            <Botao onClick={carregarNuvemLeads} carregando={sincronizando}>
              <RefreshCw size={14} style={{ marginRight: 6 }} className={sincronizando ? 'girando' : ''} /> Atualizar
            </Botao>
            <Botao onClick={() => abrirModalRetorno(null)}>
              <CalendarPlus size={16} /> 📞 Agendar Retorno com Lead
            </Botao>
            <Botao variante="primario" onClick={abrirNovo}>
              <Plus size={17} /> Novo Lead
            </Botao>
          </div>
        }
      />

      {/* Alternar entre Kanban e Lista de Retornos Agendados */}
      <div className="linha entre" style={{ marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
        <div className="abas vidro-pilula" style={{ width: 'fit-content' }}>
          <button
            type="button"
            className={`aba ${abaVisualizacao === 'kanban' ? 'ativa' : ''}`}
            onClick={() => setAbaVisualizacao('kanban')}
          >
            Kanban do Funil ({filtrados.length})
          </button>
          <button
            type="button"
            className={`aba ${abaVisualizacao === 'retornos' ? 'ativa' : ''}`}
            onClick={() => setAbaVisualizacao('retornos')}
          >
            📞 Retornos Agendados ({leadsComRetorno.length})
          </button>
        </div>

        <input
          className="entrada"
          placeholder="Buscar por nome, empresa ou nicho..."
          value={busca}
          onChange={e => setBusca(e.target.value)}
          style={{ maxWidth: 320 }}
        />
      </div>

      {/* ABA 1: KANBAN DO FUNIL */}
      {abaVisualizacao === 'kanban' && (
        <div style={{ display: 'flex', gap: 12, overflowX: 'auto', paddingBottom: 12 }}>
          {ETAPAS.map(etapa => {
            const cards = filtrados.filter(l => l.etapa === etapa.id);
            return (
              <div key={etapa.id} style={{ minWidth: 250, flex: '0 0 250px' }}
                onDragOver={e => e.preventDefault()} onDrop={() => onDrop(etapa.id)}>
                <div className="linha entre" style={{ marginBottom: 8, padding: '0 2px' }}>
                  <span className="titulo-card" style={{ fontSize: 13 }}>{etapa.rotulo}</span>
                  <Chip>{cards.length}</Chip>
                </div>
                <div className="coluna" style={{ gap: 8 }}>
                  {cards.length === 0 && (
                    <div className="vidro-painel" style={{ padding: 12, borderRadius: 14, textAlign: 'center' }}>
                      <p className="pequeno secundario">Nenhum lead</p>
                    </div>
                  )}
                  {cards.map(lead => {
                    const vencido = lead.proximo_contato && lead.proximo_contato < hoje();
                    const hojeMarcado = lead.proximo_contato && lead.proximo_contato.slice(0, 10) === hoje();
                    return (
                      <div key={lead.id} draggable
                        onDragStart={() => onDragStart(lead.id)}
                        onClick={() => setDetalhesId(lead.id)}
                        className={`vidro-painel ${vencido ? 'atrasado' : ''}`}
                        style={{ padding: '12px 14px', borderRadius: 14, cursor: 'pointer', borderLeft: `3px solid ${COR_ETAPA[lead.etapa]}` }}>
                        <div className="titulo" style={{ fontSize: 14, marginBottom: 4 }}>{lead.nome}</div>
                        {lead.empresa && <div className="pequeno secundario">{lead.empresa}</div>}
                        {lead.nicho && <div className="pequeno secundario">{lead.nicho} · {lead.cidade}</div>}
                        {lead.valor_estimado > 0 && <div className="pequeno num" style={{ marginTop: 4 }}>{moeda(lead.valor_estimado)}/mês</div>}

                        {/* Indicador destacado de próximo contato */}
                        {lead.proximo_contato ? (
                          <div
                            className={`pequeno linha ${vencido ? 'negativo' : hojeMarcado ? 'positivo' : 'secundario'}`}
                            style={{
                              gap: 4, marginTop: 6, padding: '3px 6px', borderRadius: 6,
                              background: vencido ? '#b4231815' : hojeMarcado ? '#2e8b5715' : 'var(--vidro-painel-b)',
                              fontWeight: 600, fontSize: 11
                            }}
                          >
                            <Clock size={12} />
                            {vencido ? '⚠️ Atrasado: ' : hojeMarcado ? '🔔 Hoje às ' : '📅 '}
                            {lead.proximo_contato.length > 10 ? `${data(lead.proximo_contato.slice(0, 10))} às ${lead.proximo_contato.slice(11, 16)}` : data(lead.proximo_contato)}
                          </div>
                        ) : null}

                        {/* Botões de Ação Direta no Card */}
                        <div className="linha entre" style={{ gap: 4, marginTop: 10 }} onClick={e => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => abrirModalRetorno(lead)}
                            title="Agendar data e horário para entrar em contato"
                            style={{
                              display: 'inline-flex', alignItems: 'center', gap: 4,
                              padding: '5px 8px', borderRadius: 6, fontSize: 11, fontWeight: 500,
                              background: 'var(--destaque)18', color: 'var(--destaque)', border: 'none', cursor: 'pointer'
                            }}
                          >
                            <CalendarPlus size={13} /> {lead.proximo_contato ? 'Alterar Retorno' : 'Agendar Retorno'}
                          </button>

                          <div className="linha" style={{ gap: 4 }}>
                            <BotaoIcone rotulo="Copilot de Mensagens" onClick={() => setCopilotLead(lead)}>
                              <Sparkles size={14} />
                            </BotaoIcone>
                            <BotaoIcone rotulo="WhatsApp" onClick={() => whatsapp(lead)}>
                              <MessageCircle size={14} />
                            </BotaoIcone>
                            <BotaoIcone rotulo="Detalhes" onClick={() => setDetalhesId(lead.id)}>
                              <ChevronRight size={14} />
                            </BotaoIcone>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ABA 2: LISTA DE RETORNOS DE LEADS AGENDADOS */}
      {abaVisualizacao === 'retornos' && (
        <div className="coluna" style={{ gap: 14 }}>
          {leadsComRetorno.length === 0 ? (
            <Vazio
              texto="Nenhum lead com retorno agendado no momento."
              acao={
                <Botao variante="primario" onClick={() => abrirModalRetorno(null)}>
                  <CalendarPlus size={15} /> Agendar Primeiro Retorno
                </Botao>
              }
            />
          ) : (
            <Card titulo={`Todos os Retornos Agendados (${leadsComRetorno.length})`}>
              <div className="lista">
                {leadsComRetorno.map(lead => {
                  const vencido = (lead.proximo_contato ?? '').slice(0, 10) < hoje();
                  const eHoje = (lead.proximo_contato ?? '').slice(0, 10) === hoje();
                  const dataFormatada = lead.proximo_contato && lead.proximo_contato.length > 10
                    ? `${data(lead.proximo_contato.slice(0, 10))} às ${lead.proximo_contato.slice(11, 16)}`
                    : data(lead.proximo_contato ?? '');
                  const tel = (lead.whatsapp || lead.telefone || '').replace(/\D/g, '');

                  return (
                    <div key={lead.id} className={`item ${vencido ? 'atrasado' : ''}`} style={{ alignItems: 'flex-start', gap: 10 }}>
                      <div className="cresce">
                        <div className="linha" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                          <span className="titulo" style={{ fontWeight: 600 }}>{lead.nome}</span>
                          <Chip cor={vencido ? 'erro' : eHoje ? 'ok' : 'destaque'}>
                            {vencido ? '⚠️ Atrasado' : eHoje ? '🔔 Hoje' : '📅 Agendado'}
                          </Chip>
                          <Chip>{ETAPAS.find(e => e.id === lead.etapa)?.rotulo}</Chip>
                        </div>
                        <div className="pequeno secundario">
                          {lead.empresa && <span><strong>Empresa:</strong> {lead.empresa} · </span>}
                          {lead.nicho && <span><strong>Nicho:</strong> {lead.nicho} · </span>}
                          {lead.cidade && <span><strong>Cidade:</strong> {lead.cidade} · </span>}
                          <span><strong>Contato marcado para:</strong> {dataFormatada}</span>
                        </div>
                        {lead.observacoes && (
                          <div className="pequeno secundario" style={{ marginTop: 4, fontStyle: 'italic', background: 'var(--vidro-painel-b)', padding: '4px 8px', borderRadius: 6 }}>
                            {lead.observacoes.split('\n').pop()}
                          </div>
                        )}
                      </div>

                      <div className="linha" style={{ gap: 6, flex: 'none' }}>
                        <Botao onClick={() => abrirModalRetorno(lead)}>
                          <CalendarPlus size={14} /> Reagendar
                        </Botao>
                        {tel && (
                          <a
                            href={`https://wa.me/55${tel}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              display: 'inline-flex', alignItems: 'center', gap: 4,
                              padding: '6px 12px', borderRadius: 8, fontSize: 13, fontWeight: 500,
                              background: '#25d36620', color: '#25d366', textDecoration: 'none',
                            }}
                          >
                            <MessageCircle size={14} /> WhatsApp
                          </a>
                        )}
                        {tel && (
                          <a
                            href={`tel:+55${tel}`}
                            style={{
                              display: 'inline-flex', alignItems: 'center', gap: 4,
                              padding: '6px 12px', borderRadius: 8, fontSize: 13, fontWeight: 500,
                              background: 'var(--destaque)20', color: 'var(--destaque)', textDecoration: 'none',
                            }}
                          >
                            <PhoneCall size={14} /> Ligar
                          </a>
                        )}
                        <BotaoIcone rotulo="Detalhes" onClick={() => setDetalhesId(lead.id)}>
                          <ChevronRight size={14} />
                        </BotaoIcone>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Modal Formulário */}
      <Modal titulo={formAberto === 'novo' ? 'Novo Lead' : 'Editar Lead'} aberto={!!formAberto} aoFechar={() => setFormAberto(null)}
        rodape={<Botao variante="primario" onClick={confirmarForm}>Salvar Lead</Botao>}>
        <div className="coluna" style={{ gap: 12 }}>
          <div className="grade grade-2">
            <Campo rotulo="Nome *"><input className="entrada" value={form.nome} onChange={e => set('nome', e.target.value)} autoFocus /></Campo>
            <Campo rotulo="Empresa"><input className="entrada" value={form.empresa} onChange={e => set('empresa', e.target.value)} /></Campo>
          </div>
          <div className="grade grade-2">
            <Campo rotulo="Telefone"><input className="entrada" value={form.telefone} onChange={e => set('telefone', e.target.value)} /></Campo>
            <Campo rotulo="WhatsApp"><input className="entrada" value={form.whatsapp} onChange={e => set('whatsapp', e.target.value)} /></Campo>
          </div>
          <div className="grade grade-2">
            <Campo rotulo="E-mail"><input className="entrada" type="email" value={form.email} onChange={e => set('email', e.target.value)} /></Campo>
            <Campo rotulo="Cidade"><input className="entrada" value={form.cidade} onChange={e => set('cidade', e.target.value)} /></Campo>
          </div>
          <div className="grade grade-2">
            <Campo rotulo="Nicho"><input className="entrada" value={form.nicho} onChange={e => set('nicho', e.target.value)} placeholder="Ex: Pizzaria, Clínica..." /></Campo>
            <Campo rotulo="Origem">
              <select className="entrada" value={form.origem} onChange={e => set('origem', e.target.value)}>
                {ORIGENS.map(o => <option key={o} value={o}>{o}</option>)}
              </select>
            </Campo>
          </div>
          <div className="grade grade-2">
            <Campo rotulo="Etapa">
              <select className="entrada" value={form.etapa} onChange={e => set('etapa', e.target.value as Lead['etapa'])}>
                {ETAPAS.map(e => <option key={e.id} value={e.id}>{e.rotulo}</option>)}
              </select>
            </Campo>
            <Campo rotulo="Valor Estimado (R$/mês)">
              <input className="entrada" type="number" min="0" step="0.01" value={form.valor_estimado || ''} onChange={e => set('valor_estimado', numero(e.target.value))} />
            </Campo>
          </div>
          <Campo rotulo="Próximo Contato">
            <input className="entrada" type="date" value={form.proximo_contato || ''} onChange={e => set('proximo_contato', e.target.value || null)} />
          </Campo>
          <Campo rotulo="Observações" acao={<AssistenteTexto valor={form.observacoes} aoCorrigir={v => set('observacoes', v)} />}>
            <textarea className="entrada" rows={3} value={form.observacoes} onChange={e => set('observacoes', e.target.value)} placeholder="Anotações sobre o negócio, perfil do lead..." />
          </Campo>
        </div>
      </Modal>

      {/* Modal Detalhes */}
      <Modal titulo={leadSelecionado?.nome ?? ''} aberto={!!detalhesId} aoFechar={() => setDetalhesId(null)}>
        {leadSelecionado && (
          <div className="coluna" style={{ gap: 16 }}>
            <div className="linha" style={{ gap: 8, flexWrap: 'wrap' }}>
              <Chip>{ETAPAS.find(e => e.id === leadSelecionado.etapa)?.rotulo}</Chip>
              {leadSelecionado.empresa && <span className="secundario pequeno">{leadSelecionado.empresa}</span>}
              {leadSelecionado.nicho && <span className="secundario pequeno">{leadSelecionado.nicho}</span>}
            </div>
            <div className="lista">
              {leadSelecionado.telefone && <div className="item" style={{ cursor: 'default' }}><span className="cresce secundario">Telefone</span><span>{leadSelecionado.telefone}</span></div>}
              {leadSelecionado.email && <div className="item" style={{ cursor: 'default' }}><span className="cresce secundario">E-mail</span><span>{leadSelecionado.email}</span></div>}
              {leadSelecionado.cidade && <div className="item" style={{ cursor: 'default' }}><span className="cresce secundario">Cidade</span><span>{leadSelecionado.cidade}</span></div>}
              {leadSelecionado.valor_estimado > 0 && <div className="item" style={{ cursor: 'default' }}><span className="cresce secundario">Valor Estimado</span><span className="num">{moeda(leadSelecionado.valor_estimado)}/mês</span></div>}
              {leadSelecionado.proximo_contato && <div className="item" style={{ cursor: 'default' }}><span className="cresce secundario">Próximo Contato</span><span>{data(leadSelecionado.proximo_contato)}</span></div>}
              {leadSelecionado.motivo_perda && <div className="item" style={{ cursor: 'default' }}><span className="cresce secundario">Motivo da Perda</span><span>{leadSelecionado.motivo_perda}</span></div>}
            </div>
            {leadSelecionado.observacoes && <p className="secundario pequeno">{leadSelecionado.observacoes}</p>}

            {/* Mover para outra etapa */}
            <div>
              <p className="pequeno secundario" style={{ marginBottom: 6 }}>Mover para:</p>
              <div className="linha" style={{ gap: 6, flexWrap: 'wrap' }}>
                {ETAPAS.filter(e => e.id !== leadSelecionado.etapa).map(e => (
                  <Botao key={e.id} onClick={() => mover(leadSelecionado, e.id)}>
                    <ArrowRight size={13} /> {e.rotulo}
                  </Botao>
                ))}
              </div>
            </div>

            {/* Histórico de interações */}
            <div>
              <p className="titulo-card" style={{ fontSize: 14, marginBottom: 8 }}>Histórico de Interações</p>
              <div className="coluna" style={{ gap: 6, marginBottom: 10 }}>
                <div className="linha" style={{ gap: 8 }}>
                  <select className="entrada" value={novaInteracao.tipo} onChange={e => setNovaInteracao(n => ({ ...n, tipo: e.target.value as LeadInteracao['tipo'] }))} style={{ flex: 'none', width: 130 }}>
                    <option value="nota">Nota</option>
                    <option value="whatsapp">WhatsApp</option>
                    <option value="ligacao">Ligação</option>
                    <option value="reuniao">Reunião</option>
                  </select>
                  <input className="entrada" placeholder="Descreva a interação..." value={novaInteracao.descricao}
                    onChange={e => setNovaInteracao(n => ({ ...n, descricao: e.target.value }))}
                    onKeyDown={e => e.key === 'Enter' && adicionarInteracao()} style={{ flex: 1 }} />
                  <Botao onClick={adicionarInteracao}><Plus size={14} /></Botao>
                </div>
              </div>
              {interacoesLead.length === 0 && <p className="secundario pequeno">Nenhuma interação registrada.</p>}
              <div className="lista">
                {interacoesLead.slice(0, 20).map(i => (
                  <div key={i.id} className="item" style={{ cursor: 'default', alignItems: 'flex-start' }}>
                    <div className="cresce">
                      <div className="linha" style={{ gap: 6, marginBottom: 2 }}>
                        <Chip>{i.tipo}</Chip>
                        <span className="pequeno secundario">{data(i.data)}</span>
                      </div>
                      <div className="pequeno">{i.descricao}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Ações */}
            <div className="linha" style={{ gap: 8, flexWrap: 'wrap' }}>
              <Botao onClick={() => whatsapp(leadSelecionado)}><MessageCircle size={14} /> WhatsApp</Botao>
              <Botao onClick={() => { setDetalhesId(null); setCopilotLead(leadSelecionado); }}><Sparkles size={14} /> Copilot WhatsApp</Botao>
              <Botao onClick={() => abrirModalRetorno(leadSelecionado)}><CalendarPlus size={14} /> Agendar Retorno</Botao>
              <Botao onClick={() => { setDetalhesId(null); abrirEditar(leadSelecionado); }}><User size={14} /> Editar</Botao>
              {leadSelecionado.etapa === 'fechado' && (
                <Botao variante="primario" onClick={() => converterEmCliente(leadSelecionado)}>Converter em Cliente</Botao>
              )}
              <Botao variante="perigo" onClick={() => { if (confirm('Excluir este lead?')) excluir(leadSelecionado.id); }}>
                <Trash2 size={14} /> Excluir
              </Botao>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Agendar Retorno com o Lead */}
      <Modal titulo={`Agendar Retorno / Ligar — ${agendandoRetorno?.nome ?? ''}`} aberto={!!agendandoRetorno} aoFechar={() => setAgendandoRetorno(null)}
        rodape={<Botao variante="primario" onClick={confirmarRetorno}><CalendarPlus size={15} /> Confirmar & Salvar na Agenda</Botao>}>
        {agendandoRetorno && (
          <div className="coluna" style={{ gap: 14 }}>
            {/* Selecionar Lead */}
            <Campo rotulo="Selecionar Lead para Retorno *">
              <select
                className="entrada"
                value={agendandoRetorno.id}
                onChange={e => {
                  const escolhido = leads.find(l => l.id === e.target.value);
                  if (escolhido) setAgendandoRetorno(escolhido);
                }}
              >
                {leads.filter(l => !l.excluido).map(l => (
                  <option key={l.id} value={l.id}>
                    {l.nome} {l.empresa ? `(${l.empresa})` : ''} - {ETAPAS.find(et => et.id === l.etapa)?.rotulo}
                  </option>
                ))}
              </select>
            </Campo>

            {/* Card com resumo do lead */}
            <div className="vidro-painel" style={{ padding: '12px 14px', borderRadius: 14 }}>
              <p className="pequeno secundario">Lead que pediu para entrar em contato:</p>
              <p style={{ fontSize: 16, fontWeight: 600, marginTop: 2 }}>{agendandoRetorno.nome}</p>
              <div className="linha" style={{ gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                {agendandoRetorno.empresa && <Chip>{agendandoRetorno.empresa}</Chip>}
                {agendandoRetorno.nicho && <Chip>{agendandoRetorno.nicho}</Chip>}
                {agendandoRetorno.cidade && <Chip>{agendandoRetorno.cidade}</Chip>}
                {(agendandoRetorno.whatsapp || agendandoRetorno.telefone) && (
                  <span className="pequeno secundario">Tel: <strong>{agendandoRetorno.whatsapp || agendandoRetorno.telefone}</strong></span>
                )}
              </div>
            </div>

            <div className="grade grade-2">
              <Campo rotulo="Data do Retorno *">
                <input className="entrada" type="date" value={formRetorno.data} onChange={e => setFormRetorno(prev => ({ ...prev, data: e.target.value }))} autoFocus />
              </Campo>
              <Campo rotulo="Horário Marcado *">
                <input className="entrada" type="time" value={formRetorno.hora} onChange={e => setFormRetorno(prev => ({ ...prev, hora: e.target.value }))} />
              </Campo>
            </div>

            <Campo rotulo="O que falar / Assunto do Retorno" acao={<AssistenteTexto valor={formRetorno.pauta} aoCorrigir={v => setFormRetorno(prev => ({ ...prev, pauta: v }))} />}>
              <textarea
                className="entrada"
                rows={3}
                placeholder="Ex: Lead pediu para ligar após a reunião com o sócio; apresentar proposta de R$ 1.500/mês para tráfego local..."
                value={formRetorno.pauta}
                onChange={e => setFormRetorno(prev => ({ ...prev, pauta: e.target.value }))}
              />
            </Campo>

            <label className="marcador" style={{ cursor: 'pointer' }}>
              <input type="checkbox" checked={formRetorno.inserirNaAgenda} onChange={e => setFormRetorno(prev => ({ ...prev, inserirNaAgenda: e.target.checked }))} />
              <span>Colocar automaticamente como compromisso na <strong>Agenda do Atlas</strong> com lembrete</span>
            </label>
          </div>
        )}
      </Modal>

      {/* Modal Motivo da Perda */}
      <Modal titulo="Motivo da Perda" aberto={!!moverPara} aoFechar={() => setMoverPara(null)}
        rodape={<Botao variante="primario" onClick={confirmarPerda}>Confirmar</Botao>}>
        <Campo rotulo="Por que este lead foi perdido?">
          <textarea className="entrada" rows={3} value={motivo} onChange={e => setMotivo(e.target.value)} placeholder="Ex: Preço alto, foi para concorrente, não tinha budget..." autoFocus />
        </Campo>
      </Modal>

      {/* Modal Copilot WhatsApp */}
      <Modal titulo={`Copilot de Mensagens WhatsApp — ${copilotLead?.nome ?? ''}`} aberto={!!copilotLead} aoFechar={() => setCopilotLead(null)}>
        {copilotLead && (
          <div className="coluna" style={{ gap: 14 }}>
            <p className="secundario pequeno">
              Selecione um modelo de mensagem estratégica para enviar no WhatsApp de <strong>{copilotLead.nome}</strong> ({copilotLead.whatsapp || copilotLead.telefone || 'sem telefone'}).
            </p>
            <div className="coluna" style={{ gap: 10 }}>
              {getModelosMensagem(copilotLead).map((mod, idx) => (
                <div key={idx} className="vidro-painel" style={{ padding: 14, borderRadius: 12 }}>
                  <div className="linha entre" style={{ marginBottom: 6, flexWrap: 'wrap', gap: 6 }}>
                    <span style={{ fontWeight: 600, fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span>{mod.icone}</span> {mod.titulo}
                    </span>
                    <Botao
                      variante="primario"
                      style={{ fontSize: 12, padding: '4px 10px' }}
                      onClick={() => dispararMensagemCopilot(copilotLead, mod.titulo, mod.texto)}
                    >
                      <Send size={13} /> Enviar no WhatsApp
                    </Botao>
                  </div>
                  <p style={{ fontSize: 12, color: 'var(--texto-secundario)', whiteSpace: 'pre-wrap', lineHeight: 1.4, margin: 0, background: 'rgba(0,0,0,0.03)', padding: '8px 10px', borderRadius: 8 }}>
                    {mod.texto}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Parabéns / Lead Fechado */}
      <Modal titulo="🎉 Parabéns! Negócio Fechado!" aberto={!!leadFechadoModal} aoFechar={() => setLeadFechadoModal(null)}
        rodape={
          <div className="linha" style={{ gap: 8, justifyContent: 'flex-end', width: '100%' }}>
            <Botao onClick={() => setLeadFechadoModal(null)}>Continuar no Funil</Botao>
            <Botao variante="primario" onClick={() => {
              const l = leadFechadoModal;
              setLeadFechadoModal(null);
              if (l) converterEmCliente(l);
            }}>
              Converter em Cliente Agora
            </Botao>
          </div>
        }>
        {leadFechadoModal && (
          <div className="coluna" style={{ gap: 12, textAlign: 'center', padding: '10px 0' }}>
            <div style={{ fontSize: 42 }}>🚀</div>
            <h3 style={{ fontSize: 17, fontWeight: 700, margin: 0 }}>
              {leadFechadoModal.nome} {leadFechadoModal.empresa ? `(${leadFechadoModal.empresa})` : ''}
            </h3>
            {leadFechadoModal.valor_estimado > 0 && (
              <p className="num" style={{ fontSize: 18, color: 'var(--ok)', margin: 0, fontWeight: 700 }}>
                {moeda(leadFechadoModal.valor_estimado)}/mês
              </p>
            )}
            <p className="secundario pequeno" style={{ maxWidth: 380, margin: '0 auto', lineHeight: 1.5 }}>
              O lead foi salvo com sucesso na etapa <strong>Fechado</strong> no banco de dados. Deseja cadastrá-lo diretamente na sua carteira de clientes ativos e abrir o gerador de contratos?
            </p>
          </div>
        )}
      </Modal>
    </>
  );
}
