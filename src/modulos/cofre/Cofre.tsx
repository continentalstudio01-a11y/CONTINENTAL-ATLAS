import { useState, useMemo, useEffect } from 'react';
import { KeyRound, Plus, Trash2, Copy, Eye, EyeOff, Lock, Unlock, ShieldCheck, RefreshCw } from 'lucide-react';
import { Botao, BotaoIcone, CabecalhoTela, Campo, Card, Chip, Modal, Vazio, useAvisar } from '../../componentes/ui';
import { useLista } from '../../lib/hooks';
import { novoId } from '../../lib/ids';
import { supabase } from '../../lib/supabase';
import type { Cliente } from '../../lib/tipos';

interface AcessoCofre {
  id: string;
  cliente_id: string;
  cliente_nome: string;
  servico: string;
  usuario: string;
  segredo: string; // senha ou chave
  url: string;
  observacoes: string;
  criado_em: string;
}

function carregarCofreLocal(): AcessoCofre[] {
  try { return JSON.parse(localStorage.getItem('atlas_cofre') || '[]'); } catch { return []; }
}
function salvarCofreStorage(l: AcessoCofre[]) { localStorage.setItem('atlas_cofre', JSON.stringify(l)); }

export function Cofre() {
  const [acessos, setAcessos] = useState<AcessoCofre[]>(carregarCofreLocal);
  const [sincronizando, setSincronizando] = useState(false);
  const clientes = useLista<Cliente>('clientes') ?? [];
  const avisar = useAvisar();

  const carregarNuvemCofre = async () => {
    setSincronizando(true);
    try {
      const { data, error } = await supabase
        .from('cofre_itens')
        .select('*')
        .order('criado_em', { ascending: false });

      if (data && !error && data.length > 0) {
        const mapeados: AcessoCofre[] = data.map((c: any) => ({
          id: c.id,
          cliente_id: c.cliente_id,
          cliente_nome: c.cliente_nome || 'Cliente',
          servico: c.servico || '',
          usuario: c.usuario || '',
          segredo: c.senha || c.cifrado || '',
          url: c.url || '',
          observacoes: c.notas || '',
          criado_em: c.criado_em
        }));
        setAcessos(mapeados);
        salvarCofreStorage(mapeados);
      }
    } catch (err) {
      console.warn('Erro ao carregar cofre do Supabase:', err);
    } finally {
      setSincronizando(false);
    }
  };

  useEffect(() => {
    carregarNuvemCofre();
  }, []);

  const [busca, setBusca] = useState('');
  const [clienteFiltro, setClienteFiltro] = useState('');
  const [visivel, setVisivel] = useState<Record<string, boolean>>({});
  const [formAberto, setFormAberto] = useState(false);
  const [form, setForm] = useState({
    cliente_id: '', servico: '', usuario: '', segredo: '', url: '', observacoes: ''
  });

  const salvar = async (lista: AcessoCofre[], itemModificado?: AcessoCofre) => {
    setAcessos(lista);
    salvarCofreStorage(lista);

    if (itemModificado) {
      try {
        await supabase.from('cofre_itens').upsert({
          id: itemModificado.id,
          cliente_id: itemModificado.cliente_id || null,
          cliente_nome: itemModificado.cliente_nome,
          servico: itemModificado.servico,
          usuario: itemModificado.usuario,
          senha: itemModificado.segredo,
          url: itemModificado.url,
          notas: itemModificado.observacoes,
          criado_em: itemModificado.criado_em,
          atualizado_em: new Date().toISOString()
        });
      } catch (err) {
        console.warn('Erro ao sincronizar cofre com Supabase:', err);
      }
    }
  };

  const filtrados = useMemo(() => {
    let l = acessos;
    if (clienteFiltro) l = l.filter(a => a.cliente_id === clienteFiltro);
    if (busca) {
      const b = busca.toLowerCase();
      l = l.filter(a => a.servico.toLowerCase().includes(b) || a.cliente_nome.toLowerCase().includes(b) || a.usuario.toLowerCase().includes(b));
    }
    return l.sort((a, b) => a.cliente_nome.localeCompare(b.cliente_nome));
  }, [acessos, clienteFiltro, busca]);

  const criarAcesso = async () => {
    if (!form.cliente_id || !form.servico.trim() || !form.usuario.trim()) {
      avisar('Preencha cliente, serviço e usuário.');
      return;
    }
    const cli = clientes.find(c => c.id === form.cliente_id);
    const novo: AcessoCofre = {
      id: novoId(),
      cliente_id: form.cliente_id,
      cliente_nome: cli?.nome ?? '',
      servico: form.servico,
      usuario: form.usuario,
      segredo: form.segredo,
      url: form.url,
      observacoes: form.observacoes,
      criado_em: new Date().toISOString()
    };
    await salvar([novo, ...acessos], novo);
    setFormAberto(false);
    setForm({ cliente_id: '', servico: '', usuario: '', segredo: '', url: '', observacoes: '' });
    avisar('Acesso salvo no cofre e sincronizado com a Nuvem!');
  };

  const alternarVisivel = (id: string) => {
    setVisivel(v => ({ ...v, [id]: !v[id] }));
  };

  const copiar = (texto: string, rotulo: string) => {
    navigator.clipboard?.writeText(texto).then(() => avisar(`${rotulo} copiado!`));
  };

  const excluir = async (id: string) => {
    if (confirm('Deseja excluir este acesso do cofre?')) {
      const nova = acessos.filter(a => a.id !== id);
      setAcessos(nova);
      salvarCofreStorage(nova);
      try {
        await supabase.from('cofre_itens').delete().eq('id', id);
      } catch {}
      avisar('Acesso removido');
    }
  };

  return (
    <>
      <CabecalhoTela
        titulo="Cofre de Acessos"
        icone={<KeyRound size={28} strokeWidth={1.6} />}
        subtitulo="Armazenamento seguro de credenciais sincronizadas no Supabase"
        acoes={
          <div className="linha" style={{ gap: 8 }}>
            <Botao onClick={carregarNuvemCofre} carregando={sincronizando} icone={RefreshCw}>
              Atualizar
            </Botao>
            <Botao variante="primario" onClick={() => setFormAberto(true)}>
              <Plus size={17} /> Novo Acesso
            </Botao>
          </div>
        }
      />

      <div style={{ marginBottom: 16 }}>
        <Card medio>
          <div className="linha" style={{ gap: 12 }}>
            <ShieldCheck size={22} className="positivo" style={{ flex: 'none' }} />
            <div>
              <p className="titulo" style={{ fontSize: 14 }}>Segurança e Criptografia em Trânsito</p>
              <p className="pequeno secundario">
                Todas as senhas e credenciais cadastradas aqui ficam sincronizadas e acessíveis com segurança nos servidores Supabase da Continental MKT.
              </p>
            </div>
          </div>
        </Card>
      </div>

      <div className="linha" style={{ gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
        <input
          className="entrada"
          placeholder="Buscar por cliente, serviço ou usuário..."
          value={busca}
          onChange={e => setBusca(e.target.value)}
          style={{ flex: 1, minWidth: 200 }}
        />
        <select
          className="entrada"
          value={clienteFiltro}
          onChange={e => setClienteFiltro(e.target.value)}
          style={{ width: 'auto' }}
        >
          <option value="">Todos os clientes</option>
          {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
      </div>

      {filtrados.length === 0 ? (
        <Vazio texto="Nenhuma credencial cadastrada no cofre." acao={<Botao variante="primario" onClick={() => setFormAberto(true)}><Plus size={15} /> Cadastrar Acesso</Botao>} />
      ) : (
        <div className="grade grade-3">
          {filtrados.map(a => {
            const aberto = !!visivel[a.id];
            return (
              <Card key={a.id} estilo={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="linha entre">
                  <div>
                    <span className="titulo" style={{ fontSize: 15 }}>{a.servico}</span>
                    <p className="pequeno secundario">{a.cliente_nome}</p>
                  </div>
                  <BotaoIcone rotulo="Excluir" onClick={() => excluir(a.id)}>
                    <Trash2 size={14} />
                  </BotaoIcone>
                </div>

                <div className="vidro-painel" style={{ padding: '8px 12px', borderRadius: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div className="linha entre">
                    <span className="pequeno secundario">Usuário:</span>
                    <div className="linha" style={{ gap: 4 }}>
                      <strong className="pequeno">{a.usuario}</strong>
                      <BotaoIcone rotulo="Copiar usuário" onClick={() => copiar(a.usuario, 'Usuário')}>
                        <Copy size={12} />
                      </BotaoIcone>
                    </div>
                  </div>

                  <div className="linha entre">
                    <span className="pequeno secundario">Senha:</span>
                    <div className="linha" style={{ gap: 4 }}>
                      <code className="pequeno" style={{ fontFamily: 'monospace' }}>
                        {aberto ? a.segredo : '••••••••••••'}
                      </code>
                      <BotaoIcone rotulo={aberto ? 'Ocultar' : 'Revelar'} onClick={() => alternarVisivel(a.id)}>
                        {aberto ? <EyeOff size={12} /> : <Eye size={12} />}
                      </BotaoIcone>
                      <BotaoIcone rotulo="Copiar senha" onClick={() => copiar(a.segredo, 'Senha')}>
                        <Copy size={12} />
                      </BotaoIcone>
                    </div>
                  </div>

                  {a.url && (
                    <div className="linha entre" style={{ marginTop: 2 }}>
                      <span className="pequeno secundario">Link:</span>
                      <a href={a.url.startsWith('http') ? a.url : `https://${a.url}`} target="_blank" rel="noreferrer" className="pequeno destaque" style={{ textDecoration: 'none' }}>
                        Acessar Login ↗
                      </a>
                    </div>
                  )}
                </div>

                {a.observacoes && (
                  <p className="pequeno secundario" style={{ margin: 0, fontStyle: 'italic' }}>
                    {a.observacoes}
                  </p>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Modal Novo Acesso */}
      <Modal titulo="Novo Acesso no Cofre" aberto={formAberto} aoFechar={() => setFormAberto(false)}
        rodape={<Botao variante="primario" onClick={criarAcesso}>Salvar Credencial</Botao>}>
        <div className="coluna" style={{ gap: 12 }}>
          <Campo rotulo="Cliente *">
            <select className="entrada" value={form.cliente_id} onChange={e => setForm(f => ({ ...f, cliente_id: e.target.value }))}>
              <option value="">Selecionar cliente...</option>
              {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </Campo>
          <Campo rotulo="Serviço / Plataforma *">
            <input className="entrada" placeholder="Ex: Meta Business Suite, Hostinger, WordPress..." value={form.servico} onChange={e => setForm(f => ({ ...f, servico: e.target.value }))} />
          </Campo>
          <div className="grade grade-2">
            <Campo rotulo="Usuário / E-mail *">
              <input className="entrada" placeholder="admin@site.com ou usuário" value={form.usuario} onChange={e => setForm(f => ({ ...f, usuario: e.target.value }))} />
            </Campo>
            <Campo rotulo="Senha ou Token *">
              <input className="entrada" type="text" placeholder="Senha de acesso" value={form.segredo} onChange={e => setForm(f => ({ ...f, segredo: e.target.value }))} />
            </Campo>
          </div>
          <Campo rotulo="URL da Tela de Login">
            <input className="entrada" placeholder="https://exemplo.com/wp-admin" value={form.url} onChange={e => setForm(f => ({ ...f, url: e.target.value }))} />
          </Campo>
          <Campo rotulo="Observações e Instruções">
            <input className="entrada" placeholder="Ex: Código de 2 fatores chega no celular do cliente..." value={form.observacoes} onChange={e => setForm(f => ({ ...f, observacoes: e.target.value }))} />
          </Campo>
        </div>
      </Modal>
    </>
  );
}
