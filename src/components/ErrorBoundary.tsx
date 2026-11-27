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
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FFF3D5] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#FFFDF7] border border-[#E6D9B8] rounded-xl p-8 text-center shadow-sm">
            <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-[#EEF3EE] text-[#4D694E] flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-[#1E291F] mb-2">Something went wrong</h2>
            <p className="text-sm text-[#475648] mb-6 break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#4D694E] text-white text-sm font-semibold hover:bg-[#3B523C] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Zenvora
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
