import React, { Component, ErrorInfo, ReactNode } from 'react';
import logger from '../utils/logger';
import { Alert, Button } from './ui';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

/**
 * Error Boundary para capturar erros em componentes React
 * Previne que um erro em um componente quebre toda a aplicação
 */
class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    // Atualiza o state para mostrar a UI de fallback
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Log do erro para monitoramento
    logger.error('Error Boundary capturou um erro:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.href = '/dashboard';
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-surface-base px-4">
          <div className="w-full max-w-md space-y-6 rounded-xl border border-borda bg-surface p-8">
            <div className="space-y-2 text-center">
              <h1 className="text-xl font-semibold text-conteudo-heading">Algo deu errado</h1>
              <p className="text-conteudo-muted">
                Encontramos um problema inesperado. Não se preocupe, seus dados estão seguros.
              </p>
            </div>

            {/* Só em desenvolvimento. */}
            {import.meta.env.DEV && this.state.error && (
              <Alert variant="danger" title="Detalhes do erro (dev)">
                <span className="break-all font-mono text-xs">{this.state.error.toString()}</span>
              </Alert>
            )}

            <div className="flex flex-col gap-3">
              <Button fullWidth onClick={this.handleReset}>
                Voltar ao Dashboard
              </Button>
              <Button variant="secondary" fullWidth onClick={() => window.location.reload()}>
                Recarregar página
              </Button>
            </div>

            <p className="text-center text-xs text-conteudo-muted">
              Se o problema persistir, entre em contato com o suporte.
            </p>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
