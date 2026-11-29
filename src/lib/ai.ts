// ============================================================
// Continental Atlas — Integrações AI
// Suporta: OpenAI (ChatGPT / Codex), xAI (Grok)
// Streaming ao vivo (palavra por palavra) em ambos os provedores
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

// ─── Prompt de sistema padrão ──────────────────────────────────────────────
export function sistemaPadrao(): string {
  return `Você é o Assistente AI do Continental Atlas, um sistema de gestão para agências de marketing.
Ajude com gestão de clientes, campanhas, leads, propostas, contratos, financeiro e estratégias de marketing.
Responda sempre em português brasileiro, de forma objetiva e profissional.
Data atual: ${new Date().toLocaleDateString('pt-BR')}.`;
}

// ─── STREAMING — Decodifica linha SSE e extrai delta de texto ─────────────
function extrairDelta(linha: string): string {
  if (!linha.startsWith('data: ')) return '';
  const json = linha.slice(6).trim();
  if (json === '[DONE]') return '';
  try {
    type SSEChunk = { choices?: Array<{ delta?: { content?: string } }> };
    const obj = JSON.parse(json) as SSEChunk;
    return obj.choices?.[0]?.delta?.content ?? '';
  } catch {
    return '';
  }
}

// ─── STREAMING OpenAI ─────────────────────────────────────────────────────
export async function streamOpenAI(
  mensagens: MensagemChat[],
  config: ConfigAI,
  sistema: string,
  aoChunk: (texto: string) => void,
  sinal?: AbortSignal
): Promise<string> {
  const msgs: MensagemChat[] = [{ role: 'system', content: sistema }, ...mensagens];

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
      stream: true,
    }),
    signal: sinal,
  });

  if (!resp.ok) {
    const err = await resp.json().catch(() => ({})) as Record<string, unknown>;
    const errObj = err?.error as Record<string, unknown> | undefined;
    throw new Error(`OpenAI: ${String(errObj?.message ?? resp.statusText)}`);
  }

  return lerStream(resp, aoChunk);
}

// ─── STREAMING Grok / xAI ─────────────────────────────────────────────────
export async function streamGrok(
  mensagens: MensagemChat[],
  config: ConfigAI,
  sistema: string,
  aoChunk: (texto: string) => void,
  sinal?: AbortSignal
): Promise<string> {
  const msgs: MensagemChat[] = [{ role: 'system', content: sistema }, ...mensagens];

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
      stream: true,
    }),
    signal: sinal,
  });

  if (!resp.ok) {
    const err = await resp.json().catch(() => ({})) as Record<string, unknown>;
    const errObj = err?.error as Record<string, unknown> | undefined;
    throw new Error(`Grok: ${String(errObj?.message ?? resp.statusText)}`);
  }

  return lerStream(resp, aoChunk);
}

// ─── Leitor de stream SSE genérico ────────────────────────────────────────
async function lerStream(
  resp: Response,
  aoChunk: (texto: string) => void
): Promise<string> {
  const reader = resp.body?.getReader();
  if (!reader) throw new Error('Stream não disponível');

  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let textoCompleto = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const linhas = buffer.split('\n');
    buffer = linhas.pop() ?? '';

    for (const linha of linhas) {
      const delta = extrairDelta(linha.trim());
      if (delta) {
        textoCompleto += delta;
        aoChunk(delta);
      }
    }
  }

  // Processa qualquer resíduo no buffer
  if (buffer.trim()) {
    const delta = extrairDelta(buffer.trim());
    if (delta) {
      textoCompleto += delta;
      aoChunk(delta);
    }
  }

  return textoCompleto;
}

// ─── Dispatcher principal com streaming ───────────────────────────────────
export async function perguntarAIStream(
  pergunta: string,
  mensagens: MensagemChat[],
  config: ConfigAI,
  aoChunk: (texto: string) => void,
  contextoSistema?: string,
  sinal?: AbortSignal
): Promise<string> {
  const sistema = contextoSistema ?? sistemaPadrao();
  const historico: MensagemChat[] = [...mensagens, { role: 'user', content: pergunta }];

  if (config.provedor === 'openai') {
    return streamOpenAI(historico, config, sistema, aoChunk, sinal);
  }
  if (config.provedor === 'grok') {
    return streamGrok(historico, config, sistema, aoChunk, sinal);
  }
  throw new Error('Provedor AI não suportado');
}

// ─── Fallback sem streaming (para testes de conexão) ──────────────────────
export async function perguntarAI(
  pergunta: string,
  mensagens: MensagemChat[],
  config: ConfigAI,
  contextoSistema?: string
): Promise<RespostaAI> {
  const sistema = contextoSistema ?? sistemaPadrao();
  const msgs: MensagemChat[] = [
    { role: 'system', content: sistema },
    ...mensagens,
    { role: 'user', content: pergunta },
  ];

  const url =
    config.provedor === 'openai'
      ? 'https://api.openai.com/v1/chat/completions'
      : 'https://api.x.ai/v1/chat/completions';

  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.chave_api}`,
    },
    body: JSON.stringify({
      model: config.modelo,
      messages: msgs,
      temperature: 0.7,
      max_tokens: 512,
      stream: false,
    }),
  });

  if (!resp.ok) {
    const err = await resp.json().catch(() => ({})) as Record<string, unknown>;
    const errObj = err?.error as Record<string, unknown> | undefined;
    throw new Error(`${config.provedor === 'openai' ? 'OpenAI' : 'Grok'}: ${String(errObj?.message ?? resp.statusText)}`);
  }

  type AIResp = { choices: Array<{ message: { content: string } }>; usage?: { total_tokens: number } };
  const json = await resp.json() as AIResp;
  return {
    texto: json.choices[0]?.message?.content || '',
    provedor: config.provedor,
    modelo: config.modelo,
    tokens_usados: json.usage?.total_tokens,
  };
}
