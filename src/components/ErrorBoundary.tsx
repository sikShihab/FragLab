import { RotateCcw } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  resetKey?: string;
  onResetToHome?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering issue occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary] Caught UI error:', error, info.componentStack);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, message: '' });
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <section
        role="alert"
        className="lg-panel mx-auto my-12 max-w-lg px-6 py-8 text-center text-black"
      >
        <p className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-[#475569]">
          View Recovery
        </p>
        <h2 className="mt-2 font-display text-3xl uppercase text-black">
          Section Failed to Load
        </h2>
        <p className="mt-2 text-xs font-medium leading-relaxed text-[#475569]">
          {this.state.message}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={this.handleRetry}
            className="lg-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry View</span>
          </button>
          {this.props.onResetToHome && (
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                this.props.onResetToHome?.();
              }}
              className="lg-btn inline-flex items-center px-4 py-2 text-xs"
            >
              Return Home
            </button>
          )}
        </div>
      </section>
    );
  }
}
