import React from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';

interface Props {
  children: React.ReactNode;
  fallbackTitle?: string;
  onRetry?: () => void;
  resetKey?: string;
  backTo?: string;
  backLabel?: string;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Prevents any single malformed lesson block or runtime exception from blanking
 * the entire application shell, while surfacing real error messages transparently.
 */
export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error?.message || 'Unexpected rendering error' };
  }

  componentDidUpdate(prevProps: Props): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[ErrorBoundary caught]', error, info.componentStack);
  }

  render(): React.ReactNode {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="card p-6 sm:p-8 max-w-xl mx-auto my-8 space-y-4 text-center">
        <AlertTriangle className="w-10 h-10 text-amber-600 mx-auto" />
        <h2 className="text-xl font-bold">{this.props.fallbackTitle || 'Unable to load this chapter.'}</h2>
        <p className="text-xs text-muted font-mono break-words rounded-lg p-2.5" style={{ backgroundColor: 'var(--elevated)' }}>
          {this.state.errorMessage}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, errorMessage: '' });
              this.props.onRetry?.();
            }}
            className="btn-primary py-1.5 px-3.5 text-xs"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Retry
          </button>
          {this.props.backTo && (
            <a href={`#${this.props.backTo}`} className="btn-ghost py-1.5 px-3.5 text-xs">
              {this.props.backLabel || 'Back to Chapter List'}
            </a>
          )}
          <a href="#/" className="btn-ghost py-1.5 px-3.5 text-xs">
            <Home className="w-3.5 h-3.5" /> Return to Dashboard
          </a>
        </div>
      </div>
    );
  }
}
