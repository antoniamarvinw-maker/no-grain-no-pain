'use client';

import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error.message || 'Something went wrong while loading your household kitchen.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        if (parsed.error.toLowerCase().includes('quota')) {
          readable =
            'Daily database quota was reached. Quota resets at midnight Pacific Time.';
        } else if (parsed.error.toLowerCase().includes('permission')) {
          readable =
            'Access to this household could not be verified. Please sign in again or rejoin using your household invite code.';
        } else {
          readable = parsed.error;
        }
      }
    } catch {
      // Keep original error message
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Grainfree Table ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E4E3DC] rounded-2xl p-8 space-y-5">
            <div className="flex items-center gap-3 text-[#B45309]">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold text-[#1C211D]">
                Kitchen sync paused
              </h2>
            </div>
            <p className="text-sm text-[#5C655E] leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                if (typeof window !== 'undefined') {
                  window.location.reload();
                }
              }}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1E5631] text-white text-sm font-medium hover:bg-[#164225] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Grainfree Table
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
