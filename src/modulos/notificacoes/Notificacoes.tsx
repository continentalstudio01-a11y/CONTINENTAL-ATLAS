import { useState, useMemo, useEffect } from 'react';
import {
  Bell,
  CheckCheck,
  Trash2,
  Calendar,
  Receipt,
  Settings,
  Megaphone,
  FileSignature,
  Globe,
  Phone,
  RefreshCw,
  BellRing,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Botao, BotaoIcone, CabecalhoTela, Card, Chip, Vazio, Marcador, Campo, useAvisar } from '../../componentes/ui';
import { data } from '../../lib/formato';
import {
  type NotificacaoItem,
  type ConfigNotificacoes,
  type TipoNotificacao,
  EVENTO_NOTIFS,
  carregarNotifs,
  salvarNotifs,
  carregarConfigNotifs,
  salvarConfigNotifs,
  verificarNotificacoesAgora,
  pedirPermissaoNavegador,
  dispararNotificacaoNavegador,
} from '../../lib/notificacoes';

const COR_TIPO: Record<TipoNotificacao, 'erro' | 'atencao' | 'ok' | 'destaque' | undefined> = {
  cobranca: 'erro',
  tarefa: 'atencao',
  evento: 'destaque',
  campanha: 'atencao',
  contrato: 'atencao',
  lead: 'ok',
  sistema: undefined,
  dominio: 'atencao',
  aniversario: 'ok',
};

function iconeTipo(tipo: TipoNotificacao) {
  if (tipo === 'cobranca') return <Receipt size={14} />;
  if (tipo === 'evento') return <Calendar size={14} />;
  if (tipo === 'campanha') return <Megaphone size={14} />;
  if (tipo === 'contrato') return <FileSignature size={14} />;
  if (tipo === 'dominio') return <Globe size={14} />;
  if (tipo === 'lead') return <Phone size={14} />;
  if (tipo === 'tarefa') return <CheckCheck size={14} />;
  if (tipo === 'aniversario') return '🎂';
  return <Bell size={14} />;
}

export function Notificacoes() {
  const avisar = useAvisar();
  const [aba, setAba] = useState<'central' | 'config'>('central');
  const [notifs, setNotifs] = useState<NotificacaoItem[]>(carregarNotifs);
  const [cfg, setCfg] = useState<ConfigNotificacoes>(carregarConfigNotifs);
  const [filtro, setFiltro] = useState<'todas' | 'nao_lidas' | 'campanha' | 'evento' | 'cobranca'>('todas');
  const [verificando, setVerificando] = useState(false);

  useEffect(() => {
    verificarNotificacoesAgora().then(() => setNotifs(carregarNotifs()));
    const atualizar = () => setNotifs(carregarNotifs());
    window.addEventListener(EVENTO_NOTIFS, atualizar);
    return () => window.removeEventListener(EVENTO_NOTIFS, atualizar);
  }, []);

  const lista = useMemo(() => {
    let l = [...notifs].sort((a, b) => b.criada_em.localeCompare(a.criada_em));
    if (filtro === 'nao_lidas') l = l.filter((n) => !n.lida);
    else if (filtro !== 'todas') l = l.filter((n) => n.tipo === filtro);
    return l;
  }, [notifs, filtro]);

  const qtdNaoLidas = notifs.filter((n) => !n.lida).length;
  const marcarLida = (id: string) => {
    const u = notifs.map((n) => (n.id === id ? { ...n, lida: true } : n));
    setNotifs(u);
    salvarNotifs(u);
  };
  const marcarTodasLidas = () => {
    const u = notifs.map((n) => ({ ...n, lida: true }));
    setNotifs(u);
    salvarNotifs(u);
  };
  const excluir = (id: string) => {
    const u = notifs.filter((n) => n.id !== id);
    setNotifs(u);
    salvarNotifs(u);
  };
  const limparLidas = () => {
    const u = notifs.filter((n) => !n.lida);
    setNotifs(u);
    salvarNotifs(u);
  };

  const verificarManual = async () => {
    setVerificando(true);
    const novas = await verificarNotificacoesAgora();
    setNotifs(carregarNotifs());
    setVerificando(false);
    avisar(novas.length > 0 ? `${novas.length} nova(s) notificação(ões) encontrada(s)!` : 'Tudo verificado — nenhum novo alerta.');
  };

  const atualizarCfg = (parcial: Partial<ConfigNotificacoes>) => {
    const nova = { ...cfg, ...parcial };
    setCfg(nova);
    salvarConfigNotifs(nova);
  };

  const atualizarTipo = (chave: keyof ConfigNotificacoes['tipos'], valor: boolean) => {
    const nova = { ...cfg, tipos: { ...cfg.tipos, [chave]: valor } };
    setCfg(nova);
    salvarConfigNotifs(nova);
  };

  const ativarPush = async () => {
    const ok = await pedirPermissaoNavegador();
    if (ok) {
      atualizarCfg({ notificarNavegador: true });
      dispararNotificacaoNavegador('Continental Atlas', 'Notificações em tempo real ativadas com sucesso!');
      avisar('Notificações do navegador/celular ativadas!');
    } else {
      avisar('Permissão bloqueada no navegador. Libere nas configurações do site.');
    }
  };

  return (
    <>
      <CabecalhoTela
        titulo="Central de Notificações"
        icone={<Bell size={28} strokeWidth={1.6} />}
        subtitulo={
          qtdNaoLidas > 0
            ? `${qtdNaoLidas} não lida${qtdNaoLidas !== 1 ? 's' : ''} · Monitoramento ${cfg.tempoReal ? 'em tempo real ATIVO' : 'manual'}`
            : `Tudo em dia! · Monitoramento ${cfg.tempoReal ? 'em tempo real ATIVO' : 'manual'}`
        }
        acoes={
          <div className="linha" style={{ gap: 8 }}>
            <Botao onClick={verificarManual} disabled={verificando}>
              <RefreshCw size={14} /> {verificando ? 'Verificando...' : 'Verificar Agora'}
            </Botao>
            {qtdNaoLidas > 0 && (
              <Botao variante="primario" onClick={marcarTodasLidas}>
                <CheckCheck size={15} /> Todas lidas
              </Botao>
            )}
            <Botao onClick={limparLidas} variante="fantasma">
              <Trash2 size={15} /> Limpar lidas
            </Botao>
          </div>
        }
      />

      {/* Abas Principais */}
      <div className="abas vidro-pilula" style={{ marginBottom: 16 }}>
        <button type="button" className={`aba ${aba === 'central' ? 'ativa' : ''}`} onClick={() => setAba('central')}>
          Alertas ({notifs.length})
        </button>
        <button type="button" className={`aba ${aba === 'config' ? 'ativa' : ''}`} onClick={() => setAba('config')}>
          <Settings size={14} style={{ marginRight: 6, verticalAlign: -2 }} /> Configurar Tempo Real
        </button>
      </div>

      {aba === 'central' && (
        <>
          <div className="abas vidro-pilula" style={{ marginBottom: 16 }}>
            <button type="button" className={`aba ${filtro === 'todas' ? 'ativa' : ''}`} onClick={() => setFiltro('todas')}>
              Todas ({notifs.length})
            </button>
            <button type="button" className={`aba ${filtro === 'nao_lidas' ? 'ativa' : ''}`} onClick={() => setFiltro('nao_lidas')}>
              Não lidas ({qtdNaoLidas})
            </button>
            <button type="button" className={`aba ${filtro === 'campanha' ? 'ativa' : ''}`} onClick={() => setFiltro('campanha')}>
              Campanhas
            </button>
            <button type="button" className={`aba ${filtro === 'evento' ? 'ativa' : ''}`} onClick={() => setFiltro('evento')}>
              Datas & Agenda
            </button>
            <button type="button" className={`aba ${filtro === 'cobranca' ? 'ativa' : ''}`} onClick={() => setFiltro('cobranca')}>
              Cobranças
            </button>
          </div>

          {lista.length === 0 ? (
            <Vazio texto="Nenhuma notificação nesta categoria." />
          ) : (
            <Card>
              <div className="lista">
                {lista.map((n) => {
                  const isExterno = n.link.startsWith('http');
                  const row = (
                    <div className="item" style={{ cursor: 'pointer', opacity: n.lida ? 0.6 : 1 }}>
                      <div style={{ flex: 'none' }}>
                        <Chip cor={COR_TIPO[n.tipo]}>{iconeTipo(n.tipo)}</Chip>
                      </div>
                      <div className="cresce">
                        <div className="titulo" style={{ fontWeight: n.lida ? 400 : 600 }}>
                          {n.titulo}
                        </div>
                        <div className="pequeno secundario">{n.corpo}</div>
                        <div className="pequeno secundario" style={{ fontSize: 11 }}>
                          {data(n.criada_em.slice(0, 10))}
                        </div>
                      </div>
                      <div className="linha" style={{ gap: 4, flex: 'none' }}>
                        {!n.lida && (
                          <BotaoIcone
                            rotulo="Lida"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              marcarLida(n.id);
                            }}
                          >
                            <CheckCheck size={13} />
                          </BotaoIcone>
                        )}
                        <BotaoIcone
                          rotulo="Excluir"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            excluir(n.id);
                          }}
                        >
                          <Trash2 size={13} />
                        </BotaoIcone>
                      </div>
                    </div>
                  );
                  return isExterno ? (
                    <a key={n.id} href={n.link} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }} onClick={() => marcarLida(n.id)}>
                      {row}
                    </a>
                  ) : (
                    <Link key={n.id} to={n.link} style={{ textDecoration: 'none' }} onClick={() => marcarLida(n.id)}>
                      {row}
                    </Link>
                  );
                })}
              </div>
            </Card>
          )}
        </>
      )}

      {aba === 'config' && (
        <div className="coluna" style={{ gap: 18 }}>
          <Card
            titulo="Monitoramento em Tempo Real & Push"
            acao={
              <Botao variante="primario" onClick={ativarPush}>
                <BellRing size={15} /> Testar / Ativar Push
              </Botao>
            }
          >
            <div className="coluna" style={{ gap: 10 }}>
              <Marcador rotulo="Ativar sistema de notificações" marcado={cfg.ativo} aoMudar={(v) => atualizarCfg({ ativo: v })} />
              <Marcador
                rotulo="Verificar em tempo real a cada 30 segundos (com aviso na tela)"
                marcado={cfg.tempoReal}
                aoMudar={(v) => atualizarCfg({ tempoReal: v })}
              />
              <Marcador
                rotulo="Enviar alerta Push no Celular / Navegador"
                marcado={cfg.notificarNavegador}
                aoMudar={(v) => atualizarCfg({ notificarNavegador: v })}
              />
            </div>
          </Card>

          <Card titulo="Antecedência dos Alertas (Datas e Prazos)">
            <div className="grade grade-2">
              <Campo rotulo="Fim de Campanha (dias antes)">
                <input
                  className="entrada"
                  type="number"
                  min={0}
                  max={30}
                  value={cfg.diasAntecedenciaCampanha}
                  onChange={(e) => atualizarCfg({ diasAntecedenciaCampanha: Math.max(0, Number(e.target.value) || 0) })}
                />
              </Campo>
              <Campo rotulo="Reuniões / Eventos na Agenda (minutos antes)">
                <input
                  className="entrada"
                  type="number"
                  min={0}
                  max={180}
                  value={cfg.minutosAntesEvento}
                  onChange={(e) => atualizarCfg({ minutosAntesEvento: Math.max(0, Number(e.target.value) || 0) })}
                />
              </Campo>
              <Campo rotulo="Cobranças a Vencer (dias antes)">
                <input
                  className="entrada"
                  type="number"
                  min={0}
                  max={30}
                  value={cfg.diasAntecedenciaCobranca}
                  onChange={(e) => atualizarCfg({ diasAntecedenciaCobranca: Math.max(0, Number(e.target.value) || 0) })}
                />
              </Campo>
              <Campo rotulo="Contratos & Domínios (dias antes)">
                <input
                  className="entrada"
                  type="number"
                  min={0}
                  max={90}
                  value={cfg.diasAntecedenciaContrato}
                  onChange={(e) => {
                    const dias = Math.max(0, Number(e.target.value) || 0);
                    atualizarCfg({ diasAntecedenciaContrato: dias, diasAntecedenciaDominio: dias });
                  }}
                />
              </Campo>
            </div>
          </Card>

          <Card titulo="Categorias Monitoradas">
            <div className="grade grade-2">
              <Marcador rotulo="📣 Fim de Campanha (Tráfego Pago)" marcado={cfg.tipos.campanha} aoMudar={(v) => atualizarTipo('campanha', v)} />
              <Marcador rotulo="📅 Datas, Reuniões e Agenda" marcado={cfg.tipos.evento} aoMudar={(v) => atualizarTipo('evento', v)} />
              <Marcador rotulo="💸 Cobranças Atrasadas e a Vencer" marcado={cfg.tipos.cobranca} aoMudar={(v) => atualizarTipo('cobranca', v)} />
              <Marcador rotulo="✅ Tarefas Vencidas e do Dia" marcado={cfg.tipos.tarefa} aoMudar={(v) => atualizarTipo('tarefa', v)} />
              <Marcador rotulo="📞 Retorno de Leads (Funil)" marcado={cfg.tipos.lead} aoMudar={(v) => atualizarTipo('lead', v)} />
              <Marcador rotulo="📄 Vencimento de Contratos" marcado={cfg.tipos.contrato} aoMudar={(v) => atualizarTipo('contrato', v)} />
              <Marcador rotulo="🌐 Vencimento de Domínios & Sites" marcado={cfg.tipos.dominio} aoMudar={(v) => atualizarTipo('dominio', v)} />
              <Marcador rotulo="🎂 Aniversário de Clientes" marcado={cfg.tipos.aniversario} aoMudar={(v) => atualizarTipo('aniversario', v)} />
            </div>
          </Card>
        </div>
      )}
    </>
  );
}
