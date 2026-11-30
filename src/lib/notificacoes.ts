// ============================================================
// Continental Atlas — Motor de Notificações em Tempo Real & Configurável
// Monitora: Datas/Agenda, Fim de Campanha, Cobranças, Tarefas,
// Contratos, Domínios, Retorno de Leads e Aniversários.
// ============================================================

import { db } from './db';
import { data as fmtData, hoje, somarDias } from './formato';
import type { Lead } from './tipos';

export type TipoNotificacao =
  | 'evento'
  | 'campanha'
  | 'cobranca'
  | 'tarefa'
  | 'lead'
  | 'contrato'
  | 'dominio'
  | 'aniversario'
  | 'sistema';

export interface NotificacaoItem {
  id: string;
  tipo: TipoNotificacao;
  titulo: string;
  corpo: string;
  link: string;
  lida: boolean;
  criada_em: string;
}

export interface ConfigNotificacoes {
  ativo: boolean;
  tempoReal: boolean;
  notificarNavegador: boolean;
  diasAntecedenciaCampanha: number;
  diasAntecedenciaCobranca: number;
  diasAntecedenciaContrato: number;
  diasAntecedenciaDominio: number;
  minutosAntesEvento: number;
  tipos: {
    evento: boolean;
    campanha: boolean;
    cobranca: boolean;
    tarefa: boolean;
    lead: boolean;
    contrato: boolean;
    dominio: boolean;
    aniversario: boolean;
  };
}

export const CONFIG_NOTIF_PADRAO: ConfigNotificacoes = {
  ativo: true,
  tempoReal: true,
  notificarNavegador: true,
  diasAntecedenciaCampanha: 3,
  diasAntecedenciaCobranca: 3,
  diasAntecedenciaContrato: 15,
  diasAntecedenciaDominio: 15,
  minutosAntesEvento: 15,
  tipos: {
    evento: true,
    campanha: true,
    cobranca: true,
    tarefa: true,
    lead: true,
    contrato: true,
    dominio: true,
    aniversario: true,
  },
};

const STORAGE_NOTIFS = 'atlas_notificacoes';
const STORAGE_CONFIG = 'atlas_notificacoes_config';
export const EVENTO_NOTIFS = 'atlas:notificacoes';

export function carregarNotifs(): NotificacaoItem[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_NOTIFS) || '[]');
  } catch {
    return [];
  }
}

export function salvarNotifs(lista: NotificacaoItem[]) {
  localStorage.setItem(STORAGE_NOTIFS, JSON.stringify(lista.slice(0, 200)));
  window.dispatchEvent(new CustomEvent(EVENTO_NOTIFS));
}

export function carregarConfigNotifs(): ConfigNotificacoes {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_CONFIG) || 'null');
    if (!raw) return CONFIG_NOTIF_PADRAO;
    return {
      ...CONFIG_NOTIF_PADRAO,
      ...raw,
      tipos: { ...CONFIG_NOTIF_PADRAO.tipos, ...(raw.tipos || {}) },
    };
  } catch {
    return CONFIG_NOTIF_PADRAO;
  }
}

export function salvarConfigNotifs(cfg: ConfigNotificacoes) {
  localStorage.setItem(STORAGE_CONFIG, JSON.stringify(cfg));
  window.dispatchEvent(new CustomEvent(EVENTO_NOTIFS));
}

export function contarNaoLidas(): number {
  return carregarNotifs().filter((n) => !n.lida).length;
}

export async function pedirPermissaoNavegador(): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  const res = await Notification.requestPermission();
  return res === 'granted';
}

export function dispararNotificacaoNavegador(titulo: string, corpo: string) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(titulo, {
      body: corpo,
      icon: '/icone-192.png',
    });
  } catch {
    // Alguns navegadores mobile exigem serviceWorker.showNotification
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready
        .then((reg) => reg.showNotification(titulo, { body: corpo, icon: '/icone-192.png' }))
        .catch(() => {});
    }
  }
}

export async function verificarNotificacoesAgora(): Promise<NotificacaoItem[]> {
  const cfg = carregarConfigNotifs();
  if (!cfg.ativo) return [];

  const atuais = carregarNotifs();
  const existentes = new Set(atuais.map((n) => n.id));
  const novas: NotificacaoItem[] = [];
  const agora = new Date();
  const agoraIso = agora.toISOString();
  const hj = hoje();

  const [clientes, cobrancas, tarefas, eventos] = await Promise.all([
    db.clientes.toArray().catch(() => []),
    db.cobrancas.toArray().catch(() => []),
    db.tarefas.toArray().catch(() => []),
    db.eventos.toArray().catch(() => []),
  ]);

  // 1. DATAS & AGENDA (Eventos hoje ou nos próximos X minutos)
  if (cfg.tipos.evento) {
    eventos
      .filter((e) => !e.excluido && e.inicio.slice(0, 10) === hj)
      .forEach((e) => {
        if (!e.dia_inteiro && e.inicio.length >= 16) {
          const dtEvento = new Date(e.inicio);
          const diffMin = Math.round((dtEvento.getTime() - agora.getTime()) / 60000);
          if (diffMin >= 0 && diffMin <= cfg.minutosAntesEvento) {
            const idUrg = `evento-iminente-${e.id}-${hj}`;
            if (!existentes.has(idUrg)) {
              novas.push({
                id: idUrg,
                tipo: 'evento',
                titulo: `⏰ Começa em ${diffMin <= 1 ? 'instantes' : `${diffMin} min`}: ${e.titulo}`,
                corpo: `Horário: ${e.inicio.slice(11, 16)}`,
                link: '/agenda',
                lida: false,
                criada_em: agoraIso,
              });
            }
          }
        }
        const idDia = `evento-hoje-${e.id}-${hj}`;
        if (!existentes.has(idDia)) {
          novas.push({
            id: idDia,
            tipo: 'evento',
            titulo: `📅 Hoje: ${e.titulo}`,
            corpo: e.dia_inteiro ? 'Dia inteiro' : `Horário: ${e.inicio.slice(11, 16)}`,
            link: '/agenda',
            lida: false,
            criada_em: agoraIso,
          });
        }
      });
  }

  // 2. FIM DE CAMPANHA (atlas_metricas -> periodo_fim)
  if (cfg.tipos.campanha) {
    try {
      const metricas = JSON.parse(localStorage.getItem('atlas_metricas') || '[]') as Array<{
        id?: string;
        cliente_id?: string;
        campanha?: string;
        plataforma?: string;
        periodo_fim?: string;
      }>;
      const limiteCamp = somarDias(hj, cfg.diasAntecedenciaCampanha);
      metricas.forEach((m, idx) => {
        if (!m.periodo_fim) return;
        const fim = m.periodo_fim.slice(0, 10);
        if (fim >= hj && fim <= limiteCamp) {
          const id = `campanha-fim-${m.id || idx}-${fim}`;
          if (!existentes.has(id)) {
            const cli = clientes.find((c) => c.id === m.cliente_id);
            const nomeCamp = m.campanha || m.plataforma || 'Campanha';
            novas.push({
              id,
              tipo: 'campanha',
              titulo: fim === hj ? `🏁 Fim de campanha HOJE: ${nomeCamp}` : `📣 Campanha termina em ${fmtData(fim)}`,
              corpo: `${cli ? `Cliente: ${cli.nome} · ` : ''}Verifique resultados e renovação.`,
              link: '/campanhas',
              lida: false,
              criada_em: agoraIso,
            });
          }
        }
      });
    } catch {}
  }

  // 3. COBRANÇAS (Atrasadas ou vencendo em X dias)
  if (cfg.tipos.cobranca) {
    const limiteCob = somarDias(hj, cfg.diasAntecedenciaCobranca);
    cobrancas
      .filter((c) => !c.excluido && (c.status === 'atrasada' || (c.status === 'aberta' && c.vencimento <= limiteCob)))
      .forEach((c) => {
        const id = c.status === 'atrasada' ? `cobranca-atrasada-${c.id}` : `cobranca-venc-${c.id}-${c.vencimento}`;
        if (!existentes.has(id)) {
          const cli = clientes.find((x) => x.id === c.cliente_id);
          novas.push({
            id,
            tipo: 'cobranca',
            titulo: c.status === 'atrasada' ? `💸 Cobrança atrasada: ${cli?.nome ?? c.descricao}` : `💳 Cobrança vence em ${fmtData(c.vencimento)}`,
            corpo: `${c.descricao} · Vencimento ${fmtData(c.vencimento)}`,
            link: '/cobrancas',
            lida: false,
            criada_em: agoraIso,
          });
        }
      });
  }

  // 4. TAREFAS (Vencidas ou vencendo hoje)
  if (cfg.tipos.tarefa) {
    tarefas
      .filter((t) => !t.excluido && t.status === 'aberta' && t.prazo && t.prazo <= hj)
      .forEach((t) => {
        const vencida = t.prazo! < hj;
        const id = vencida ? `tarefa-vencida-${t.id}` : `tarefa-hoje-${t.id}-${hj}`;
        if (!existentes.has(id)) {
          novas.push({
            id,
            tipo: 'tarefa',
            titulo: vencida ? `⚠️ Tarefa vencida: ${t.titulo}` : `✅ Tarefa vence hoje: ${t.titulo}`,
            corpo: `Prazo: ${fmtData(t.prazo!)}`,
            link: '/tarefas',
            lida: false,
            criada_em: agoraIso,
          });
        }
      });
  }

  // 5. LEADS DO FUNIL (Retorno agendado para hoje)
  if (cfg.tipos.lead) {
    try {
      const leads = JSON.parse(localStorage.getItem('atlas_leads') || '[]') as Lead[];
      leads
        .filter((l) => !l.excluido && l.proximo_contato && l.proximo_contato.slice(0, 10) <= hj)
        .forEach((l) => {
          const id = `lead-retorno-${l.id}-${hj}`;
          if (!existentes.has(id)) {
            novas.push({
              id,
              tipo: 'lead',
              titulo: `📞 Retornar lead hoje: ${l.nome}`,
              corpo: `${l.empresa ? l.empresa + ' · ' : ''}Agendado para ${fmtData(l.proximo_contato!.slice(0, 10))}`,
              link: '/funil',
              lida: false,
              criada_em: agoraIso,
            });
          }
        });
    } catch {}
  }

  // 6. CONTRATOS (vigencia_fim ou data_vencimento)
  if (cfg.tipos.contrato) {
    try {
      const contratos = JSON.parse(localStorage.getItem('atlas_contratos') || '[]') as Array<{
        id: string;
        titulo?: string;
        cliente_nome?: string;
        vigencia_fim?: string | null;
      }>;
      const limiteCont = somarDias(hj, cfg.diasAntecedenciaContrato);
      contratos.forEach((c) => {
        if (!c.vigencia_fim) return;
        const fim = c.vigencia_fim.slice(0, 10);
        if (fim >= hj && fim <= limiteCont) {
          const id = `contrato-fim-${c.id}-${fim}`;
          if (!existentes.has(id)) {
            novas.push({
              id,
              tipo: 'contrato',
              titulo: `📄 Contrato vencendo: ${c.cliente_nome || c.titulo || 'Contrato'}`,
              corpo: `Vigência termina em ${fmtData(fim)}`,
              link: '/contratos',
              lida: false,
              criada_em: agoraIso,
            });
          }
        }
      });
    } catch {}
  }

  // 7. DOMÍNIOS & HOSPEDAGEM
  if (cfg.tipos.dominio) {
    try {
      const dominios = JSON.parse(localStorage.getItem('atlas_sites_dominios') || '[]') as Array<{
        id: string;
        dominio?: string;
        vencimento_dominio?: string;
        vencimento_hospedagem?: string;
      }>;
      const limiteDom = somarDias(hj, cfg.diasAntecedenciaDominio);
      dominios.forEach((d) => {
        const venc = d.vencimento_dominio || d.vencimento_hospedagem;
        if (!venc) return;
        const dt = venc.slice(0, 10);
        if (dt >= hj && dt <= limiteDom) {
          const id = `dominio-venc-${d.id}-${dt}`;
          if (!existentes.has(id)) {
            novas.push({
              id,
              tipo: 'dominio',
              titulo: `🌐 Domínio/Hospedagem vence: ${d.dominio || 'Site'}`,
              corpo: `Vencimento em ${fmtData(dt)}`,
              link: '/sites',
              lida: false,
              criada_em: agoraIso,
            });
          }
        }
      });
    } catch {}
  }

  // 8. ANIVERSÁRIOS DE CLIENTES
  if (cfg.tipos.aniversario) {
    const mesDiaHoje = hj.slice(5);
    clientes
      .filter((c) => c.status === 'ativo' && c.aniversario && !c.excluido)
      .forEach((c) => {
        const md = c.aniversario!.length >= 5 ? c.aniversario!.slice(-5) : '';
        if (md === mesDiaHoje) {
          const id = `aniversario-${c.id}-${hj.slice(0, 7)}`;
          if (!existentes.has(id)) {
            const tel = (c.whatsapp || c.telefone || '').replace(/\D/g, '');
            const link = tel
              ? `https://wa.me/55${tel}?text=${encodeURIComponent(`Parabéns, ${c.nome.split(' ')[0]}! A Continental MKT deseja um ótimo aniversário!`)}`
              : `/clientes/${c.id}`;
            novas.push({
              id,
              tipo: 'aniversario',
              titulo: `🎂 Aniversário de ${c.nome}`,
              corpo: 'Toque para enviar mensagem',
              link,
              lida: false,
              criada_em: agoraIso,
            });
          }
        }
      });
  }

  if (novas.length > 0) {
    const atualizadas = [...novas, ...atuais];
    salvarNotifs(atualizadas);
    window.dispatchEvent(new CustomEvent('atlas:nova-notificacao', { detail: novas }));
    if (cfg.notificarNavegador && novas[0]) {
      dispararNotificacaoNavegador(novas[0].titulo, novas[0].corpo);
    }
  }

  return novas;
}
