// ============================================================
// Continental Atlas — Integrações AI
// Suporta: OpenAI (ChatGPT / Codex), xAI (Grok)
// Chaves ficam salvas no Supabase (tabela config_ai)
// ============================================================

import { supabase } from './supabase';

export type ProvedorAI = 'openai' | 'grok';

export interface ConfigAI {
  provedor: ProvedorAI;
  chave_api: string;
  modelo: string;
  ativo: boolean;
  atualizado_em?: string;
}

export interface MensagemChat {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface RespostaAI {
  texto: string;
  provedor: ProvedorAI;
  modelo: string;
  tokens_usados?: number;
}

// ─── Modelos disponíveis ───────────────────────────────────────────────────
export const MODELOS_OPENAI = [
  { id: 'gpt-4o', nome: 'GPT-4o (Recomendado)' },
  { id: 'gpt-4o-mini', nome: 'GPT-4o Mini (Rápido)' },
  { id: 'gpt-4-turbo', nome: 'GPT-4 Turbo' },
  { id: 'gpt-3.5-turbo', nome: 'GPT-3.5 Turbo (Econômico)' },
  { id: 'o1-mini', nome: 'o1 Mini (Raciocínio)' },
];

export const MODELOS_GROK = [
  { id: 'grok-3', nome: 'Grok 3 (Recomendado)' },
  { id: 'grok-3-mini', nome: 'Grok 3 Mini (Rápido)' },
  { id: 'grok-2-1212', nome: 'Grok 2' },
];

// ─── Supabase: salvar/carregar config ─────────────────────────────────────
export async function salvarConfigAI(cfg: ConfigAI): Promise<void> {
  if (!supabase) throw new Error('Supabase não disponível');
  const { error } = await supabase
    .from('config_ai')
    .upsert({ ...cfg, atualizado_em: new Date().toISOString() }, { onConflict: 'provedor' });
  if (error) throw error;
}

export async function carregarConfigsAI(): Promise<ConfigAI[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('config_ai')
    .select('*')
    .order('provedor');
  if (error) return [];
  return (data as ConfigAI[]) || [];
}

export async function carregarConfigAI(provedor: ProvedorAI): Promise<ConfigAI | null> {
  if (!supabase) return null;
  const { data } = await supabase
    .from('config_ai')
    .select('*')
    .eq('provedor', provedor)
    .single();
  return (data as ConfigAI) || null;
}

// ─── Histórico de conversas no Supabase ───────────────────────────────────
export interface HistoricoAI {
  id?: string;
  provedor: ProvedorAI;
  modelo: string;
  contexto: string;
  pergunta: string;
  resposta: string;
  tokens_usados?: number;
  criado_em?: string;
}

export async function salvarHistoricoAI(h: HistoricoAI): Promise<void> {
  if (!supabase) return;
  await supabase.from('historico_ai').insert({
    ...h,
    criado_em: new Date().toISOString(),
  });
}

export async function carregarHistoricoAI(limite = 50): Promise<HistoricoAI[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from('historico_ai')
    .select('*')
    .order('criado_em', { ascending: false })
    .limit(limite);
  return (data as HistoricoAI[]) || [];
}

// ─── OpenAI ───────────────────────────────────────────────────────────────
export async function chamarOpenAI(
  mensagens: MensagemChat[],
  config: ConfigAI,
  sistema?: string
): Promise<RespostaAI> {
  const msgs: MensagemChat[] = sistema
    ? [{ role: 'system', content: sistema }, ...mensagens]
    : mensagens;

  const resp = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.chave_api}`,
    },
    body: JSON.stringify({
      model: config.modelo || 'gpt-4o-mini',
      messages: msgs,
      temperature: 0.7,
      max_tokens: 2048,
    }),
  });

  if (!resp.ok) {
    const err = await resp.json().catch(() => ({})) as Record<string, unknown>;
    const errObj = err?.error as Record<string, unknown> | undefined;
    throw new Error(`OpenAI: ${errObj?.message || resp.statusText}`);
  }

  type OpenAIResponse = {
    choices: Array<{ message: { content: string } }>;
    usage?: { total_tokens: number };
  };
  const json = await resp.json() as OpenAIResponse;
  return {
    texto: json.choices[0]?.message?.content || '',
    provedor: 'openai',
    modelo: config.modelo,
    tokens_usados: json.usage?.total_tokens,
  };
}

// ─── xAI Grok ─────────────────────────────────────────────────────────────
export async function chamarGrok(
  mensagens: MensagemChat[],
  config: ConfigAI,
  sistema?: string
): Promise<RespostaAI> {
  const msgs: MensagemChat[] = sistema
    ? [{ role: 'system', content: sistema }, ...mensagens]
    : mensagens;

  const resp = await fetch('https://api.x.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.chave_api}`,
    },
    body: JSON.stringify({
      model: config.modelo || 'grok-3-mini',
      messages: msgs,
      temperature: 0.7,
      max_tokens: 2048,
    }),
  });

  if (!resp.ok) {
    const err = await resp.json().catch(() => ({})) as Record<string, unknown>;
    const errObj = err?.error as Record<string, unknown> | undefined;
    throw new Error(`Grok: ${errObj?.message || resp.statusText}`);
  }

  type GrokResponse = {
    choices: Array<{ message: { content: string } }>;
    usage?: { total_tokens: number };
  };
  const json = await resp.json() as GrokResponse;
  return {
    texto: json.choices[0]?.message?.content || '',
    provedor: 'grok',
    modelo: config.modelo,
    tokens_usados: json.usage?.total_tokens,
  };
}

// ─── Dispatcher principal ─────────────────────────────────────────────────
export async function perguntarAI(
  pergunta: string,
  mensagens: MensagemChat[],
  config: ConfigAI,
  contextoSistema?: string
): Promise<RespostaAI> {
  const sistema =
    contextoSistema ||
    `Você é o Assistente AI do Continental Atlas, um sistema de gestão para agências de marketing.
Ajude com gestão de clientes, campanhas, leads, propostas, contratos, financeiro e estratégias de marketing.
Responda sempre em português brasileiro, de forma objetiva e profissional.
Data atual: ${new Date().toLocaleDateString('pt-BR')}.`;

  const historico: MensagemChat[] = [...mensagens, { role: 'user', content: pergunta }];

  if (config.provedor === 'openai') return chamarOpenAI(historico, config, sistema);
  if (config.provedor === 'grok') return chamarGrok(historico, config, sistema);
  throw new Error('Provedor AI não suportado');
}
