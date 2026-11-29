import { useState } from 'react';
import { Calendar, Clock, CheckCircle2, User, Phone, Mail, Building, Sparkles, Send, ExternalLink } from 'lucide-react';
import { Botao, Campo } from '../../componentes/ui';
import { salvar } from '../../lib/repo';
import { novoId } from '../../lib/ids';
import { data, hoje, somarDias } from '../../lib/formato';
import { supabase } from '../../lib/supabase';
import type { Evento } from '../../lib/tipos';

const HORARIOS_DISPONIVEIS = [
  '09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00'
];

const MOTIVOS = [
  'Diagnóstico Gratuito de Tráfego Pago & Anúncios',
  'Apresentação de Proposta Comercial',
  'Reunião de Alinhamento e Estratégia',
  'Criação de Site / Landing Page',
  'Outro Assunto'
];

export function AgendamentoPublico() {
  const [diaSel, setDiaSel] = useState(somarDias(hoje(), 1));
  const [horaSel, setHoraSel] = useState('14:00');
  const [motivo, setMotivo] = useState(MOTIVOS[0]);
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [email, setEmail] = useState('');
  const [empresa, setEmpresa] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [sucesso, setSucesso] = useState(false);

  // Próximos 14 dias úteis para escolha
  const diasOpcoes = Array.from({ length: 14 }).map((_, i) => somarDias(hoje(), i + 1));

  const agendar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim() || !telefone.trim()) {
      alert('Por favor, informe seu nome e WhatsApp.');
      return;
    }

    setEnviando(true);
    try {
      const inicio = `${diaSel}T${horaSel}:00-03:00`;
      const fimHora = String(Number(horaSel.slice(0, 2)) + 1).padStart(2, '0') + horaSel.slice(2);
      const fim = `${diaSel}T${fimHora}:00-03:00`;
      const agora = new Date().toISOString();

      const leadId = novoId();
      const eventoId = novoId();

      // 1. Gravar Lead no Supabase
      const novoLead = {
        id: leadId,
        nome,
        empresa: empresa || '',
        telefone,
        whatsapp: telefone,
        email: email || '',
        cidade: '',
        nicho: 'Geral',
        origem: 'Agendamento Público',
        etapa: 'reuniao',
        valor_estimado: 0,
        motivo_perda: null,
        pontuacao: 90,
        chave_externa: null,
        dados_externos: {},
        proximo_contato: diaSel,
        observacoes: `Agendou reunião para ${data(diaSel)} às ${horaSel} pelo link público. Motivo: ${motivo}`,
        cliente_id: null,
        criado_em: agora,
        atualizado_em: agora,
        excluido: false
      };

      try {
        await supabase.from('leads').insert(novoLead);
      } catch (errSupabase) {
        console.warn('Erro ao inserir lead no Supabase:', errSupabase);
      }

      // 2. Gravar Evento no Supabase
      const novoEvento = {
        id: eventoId,
        titulo: `Reunião com ${nome} (${empresa || 'Novo Lead'})`,
        tipo: 'reuniao',
        inicio,
        fim,
        dia_inteiro: false,
        local_link: 'Google Meet / WhatsApp',
        descricao: `Motivo: ${motivo}\nWhatsApp: ${telefone}\nE-mail: ${email}\nEmpresa: ${empresa}`,
        cliente_id: null,
        lead_id: leadId,
        recorrencia: 'nenhuma',
        lembretes: [15, 60],
        automatico: false,
        origem_tabela: 'leads',
        origem_id: leadId,
        google_event_id: null,
        sync_pendente: false,
        criado_em: agora,
        atualizado_em: agora,
        excluido: false
      };

      try {
        await supabase.from('eventos').insert(novoEvento);
      } catch (errSupabase) {
        console.warn('Erro ao inserir evento no Supabase:', errSupabase);
      }

      // 3. Gravar na tabela agendamentos do Supabase
      try {
        await supabase.from('agendamentos').insert({
          id: novoId(),
          nome,
          email,
          telefone,
          inicio,
          fim,
          evento_id: eventoId,
          lead_id: leadId,
          status: 'confirmado',
          criado_em: agora,
          atualizado_em: agora,
          excluido: false
        });
      } catch {}

      // 4. Salvar localmente caso esteja no mesmo navegador/dispositivo
      try {
        await salvar<Evento>('eventos', novoEvento as any);
        const leadsLocais = JSON.parse(localStorage.getItem('atlas_leads') || '[]');
        localStorage.setItem('atlas_leads', JSON.stringify([novoLead, ...leadsLocais]));
      } catch {}

      setSucesso(true);
    } catch {
      alert('Erro ao agendar reunião. Tente novamente.');
    } finally {
      setEnviando(false);
    }
  };

  if (sucesso) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <div className="vidro-painel" style={{ maxWidth: 520, width: '100%', padding: '40px 28px', borderRadius: 24, textAlign: 'center' }}>
          <CheckCircle2 size={56} className="positivo" style={{ margin: '0 auto 16px' }} />
          <h2 className="titulo-card" style={{ fontSize: 24, marginBottom: 12 }}>Reunião Agendada com Sucesso!</h2>
          <p style={{ fontSize: 16, marginBottom: 16 }}>
            Perfeito, <strong>{nome}</strong>! Nosso encontro está confirmado para o dia <strong>{data(diaSel)}</strong> às <strong>{horaSel}</strong>.
          </p>
          <div className="vidro-painel" style={{ padding: '14px 16px', borderRadius: 14, textAlign: 'left', marginBottom: 20 }}>
            <p className="pequeno secundario">Assunto:</p>
            <p><strong>{motivo}</strong></p>
            <p className="pequeno secundario" style={{ marginTop: 8 }}>Local:</p>
            <p>Online via <strong>Google Meet / WhatsApp</strong></p>
            <p className="pequeno secundario" style={{ marginTop: 8 }}>WhatsApp de confirmação:</p>
            <p><strong>{telefone}</strong></p>
          </div>
          <p className="secundario" style={{ fontSize: 14, lineHeight: 1.5, marginBottom: 20 }}>
            Nossa equipe técnica da <strong>Continental MKT</strong> entrará em contato com você via WhatsApp minutos antes do horário para enviar o link da sala.
          </p>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12, background: 'rgba(255,255,255,0.03)', borderRadius: 12, border: '1px solid var(--borda)' }}>
            <Sparkles size={16} className="destaque" />
            <span style={{ fontSize: 13, color: 'var(--texto-suave)' }}>Continental MKT • Assessoria Estratégica</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', padding: '40px 20px', maxWidth: 640, margin: '0 auto' }}>
      {/* Topo com Logo e Boas-Vindas */}
      <div style={{ textAlign: 'center', marginBottom: 32 }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 14px', borderRadius: 20, background: 'rgba(230, 57, 70, 0.1)', border: '1px solid rgba(230, 57, 70, 0.3)', marginBottom: 16 }}>
          <Sparkles size={14} style={{ color: 'var(--marca)' }} />
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1.2, textTransform: 'uppercase', color: 'var(--marca)' }}>
            Continental MKT
          </span>
        </div>
        <h1 style={{ fontSize: 28, fontWeight: 800, margin: '0 0 8px', letterSpacing: -0.5 }}>
          Agende sua Reunião Estratégica
        </h1>
        <p className="secundario" style={{ fontSize: 15, margin: 0 }}>
          Escolha o melhor dia e horário na agenda oficial da nossa diretoria.
        </p>
      </div>

      <form onSubmit={agendar} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* Motivo do Agendamento */}
        <div className="vidro-painel" style={{ padding: '20px', borderRadius: 18 }}>
          <label style={{ fontSize: 15, fontWeight: 700, display: 'block', marginBottom: 12 }}>
            1. Qual o assunto principal da nossa reunião?
          </label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {MOTIVOS.map(m => (
              <label
                key={m}
                onClick={() => setMotivo(m)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '12px 14px',
                  borderRadius: 12,
                  border: motivo === m ? '1px solid var(--marca)' : '1px solid var(--borda)',
                  background: motivo === m ? 'rgba(230, 57, 70, 0.1)' : 'rgba(255,255,255,0.02)',
                  cursor: 'pointer',
                  fontWeight: motivo === m ? 600 : 400
                }}
              >
                <input type="radio" checked={motivo === m} onChange={() => setMotivo(m)} />
                <span>{m}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Escolha do Dia */}
        <div className="vidro-painel" style={{ padding: '20px', borderRadius: 18 }}>
          <div className="linha" style={{ gap: 8, marginBottom: 12 }}>
            <Calendar size={18} className="destaque" />
            <label style={{ fontSize: 15, fontWeight: 700 }}>2. Selecione a data:</label>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: 10 }}>
            {diasOpcoes.map(d => {
              const diaObj = new Date(d + 'T12:00:00');
              const diaSemana = diaObj.toLocaleDateString('pt-BR', { weekday: 'short' });
              const isWeekend = diaObj.getDay() === 0 || diaObj.getDay() === 6;
              if (isWeekend) return null;

              const sel = diaSel === d;
              return (
                <button
                  type="button"
                  key={d}
                  onClick={() => setDiaSel(d)}
                  style={{
                    padding: '12px 10px',
                    borderRadius: 12,
                    border: sel ? '1px solid var(--marca)' : '1px solid var(--borda)',
                    background: sel ? 'rgba(230, 57, 70, 0.15)' : 'rgba(255,255,255,0.02)',
                    color: sel ? 'var(--marca)' : 'inherit',
                    cursor: 'pointer',
                    textAlign: 'center',
                    transition: 'all 0.15s'
                  }}
                >
                  <div style={{ fontSize: 12, textTransform: 'uppercase', opacity: 0.7 }}>{diaSemana}</div>
                  <div style={{ fontSize: 16, fontWeight: 700, marginTop: 2 }}>{data(d)}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Escolha do Horário */}
        <div className="vidro-painel" style={{ padding: '20px', borderRadius: 18 }}>
          <div className="linha" style={{ gap: 8, marginBottom: 12 }}>
            <Clock size={18} className="destaque" />
            <label style={{ fontSize: 15, fontWeight: 700 }}>3. Selecione o melhor horário:</label>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))', gap: 8 }}>
            {HORARIOS_DISPONIVEIS.map(h => {
              const sel = horaSel === h;
              return (
                <button
                  type="button"
                  key={h}
                  onClick={() => setHoraSel(h)}
                  style={{
                    padding: '10px 8px',
                    borderRadius: 10,
                    border: sel ? '1px solid var(--marca)' : '1px solid var(--borda)',
                    background: sel ? 'rgba(230, 57, 70, 0.15)' : 'rgba(255,255,255,0.02)',
                    color: sel ? 'var(--marca)' : 'inherit',
                    fontWeight: 700,
                    cursor: 'pointer',
                    fontSize: 14
                  }}
                >
                  {h}
                </button>
              );
            })}
          </div>
        </div>

        {/* Dados do Cliente / Lead */}
        <div className="vidro-painel" style={{ padding: '20px', borderRadius: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <label style={{ fontSize: 15, fontWeight: 700 }}>4. Seus dados de contato:</label>

          <Campo rotulo="Seu Nome Completo *">
            <input
              className="entrada"
              required
              value={nome}
              onChange={e => setNome(e.target.value)}
              placeholder="Ex: Dra. Mariana Costa"
            />
          </Campo>

          <Campo rotulo="Nome da sua Empresa ou Clínica">
            <input
              className="entrada"
              value={empresa}
              onChange={e => setEmpresa(e.target.value)}
              placeholder="Ex: Clínica Mariana Odonto"
            />
          </Campo>

          <div className="grade grade-2">
            <Campo rotulo="WhatsApp para Contato *">
              <input
                className="entrada"
                type="tel"
                required
                value={telefone}
                onChange={e => setTelefone(e.target.value)}
                placeholder="(00) 00000-0000"
              />
            </Campo>

            <Campo rotulo="Seu Melhor E-mail">
              <input
                className="entrada"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="nome@empresa.com.br"
              />
            </Campo>
          </div>
        </div>

        <Botao
          variante="primario"
          tipo="submit"
          carregando={enviando}
          icone={Send}
          estilo={{ width: '100%', padding: '16px', fontSize: 16, fontWeight: 700, borderRadius: 14 }}
        >
          {enviando ? 'Confirmando Agendamento...' : 'Confirmar Meu Agendamento'}
        </Botao>
      </form>
    </div>
  );
}
