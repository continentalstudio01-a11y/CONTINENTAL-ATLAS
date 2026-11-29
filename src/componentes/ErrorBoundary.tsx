import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackTitulo?: string;
}

interface State {
  temErro: boolean;
  erro: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    temErro: false,
    erro: null,
  };

  public static getDerivedStateFromError(erro: Error): State {
    return { temErro: true, erro };
  }

  public componentDidCatch(erro: Error, info: ErrorInfo) {
    console.error('Atlas ErrorBoundary capturou erro:', erro, info);
  }

  private tentarNovamente = () => {
    this.setState({ temErro: false, erro: null });
  };

  private recarregarTudo = () => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then((regs) => {
        regs.forEach((r) => r.unregister());
      });
    }
    try {
      localStorage.removeItem('atlas_leads');
    } catch {}
    window.location.reload();
  };

  public render() {
    if (this.state.temErro) {
      return (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: '60vh',
            padding: 24,
            textAlign: 'center',
          }}
        >
          <div
            className="vidro-painel"
            style={{
              maxWidth: 480,
              width: '100%',
              padding: '32px 24px',
              borderRadius: 20,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 16,
              border: '1px solid rgba(220, 38, 38, 0.2)',
            }}
          >
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: '50%',
                background: 'rgba(220, 38, 38, 0.1)',
                color: '#dc2626',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <AlertTriangle size={30} strokeWidth={1.8} />
            </div>

            <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0, color: 'var(--texto)' }}>
              {this.props.fallbackTitulo || 'Ops! Ocorreu um erro nesta tela'}
            </h2>

            <p style={{ fontSize: 13, color: 'var(--texto-secundario)', margin: 0, lineHeight: 1.5 }}>
              O sistema encontrou uma divergência de dados ou cache antigo do navegador.
            </p>

            {this.state.erro && (
              <div
                style={{
                  width: '100%',
                  background: 'rgba(0,0,0,0.04)',
                  padding: '8px 12px',
                  borderRadius: 8,
                  fontSize: 11,
                  fontFamily: 'monospace',
                  color: 'var(--texto-secundario)',
                  textAlign: 'left',
                  maxHeight: 90,
                  overflowY: 'auto',
                }}
              >
                {this.state.erro.message}
              </div>
            )}

            <div className="linha" style={{ gap: 10, marginTop: 8, width: '100%', justifyContent: 'center' }}>
              <button
                type="button"
                className="btn btn-primario"
                onClick={this.tentarNovamente}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}
              >
                <RefreshCw size={14} /> Tentar Novamente
              </button>

              <button
                type="button"
                className="btn btn-secundario vidro-pilula"
                onClick={this.recarregarTudo}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}
              >
                Limpar Cache e Recarregar
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
