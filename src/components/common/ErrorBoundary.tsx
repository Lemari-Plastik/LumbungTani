import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Terjadi kendala saat memuat data.' };
  }

  componentDidCatch(error: Error): void {
    console.error('LumbungTani ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-surface-canvas flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-surface-kraft rounded-2xl p-6 space-y-4">
            <div className="w-12 h-12 rounded-xl bg-terracotta-container text-terracotta-solid flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h1 className="text-xl font-bold text-ink-primary">Gangguan Sinkronisasi Data</h1>
              <p className="text-sm text-ink-muted leading-relaxed">
                Aplikasi mengalami kendala saat membaca atau menyimpan data. Silakan muat ulang halaman untuk melanjutkan.
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full h-12 rounded-full bg-sage-solid text-pure-white font-semibold text-sm flex items-center justify-center gap-2 hover:bg-primary transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Muat Ulang Aplikasi</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
