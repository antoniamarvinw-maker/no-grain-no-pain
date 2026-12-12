'use client';

import React from 'react';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { FirebaseProvider, useFirebase } from '@/components/FirebaseProvider';
import { OnboardingView } from '@/components/OnboardingView';
import { AppShell } from '@/components/AppShell';

function GrainfreeAppRouter() {
  const { user, authReady, householdLoading, householdId } = useFirebase();

  if (!authReady || (user && householdLoading)) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center p-6">
        <div className="space-y-3 text-center">
          <p className="font-[family-name:var(--font-display)] text-2xl font-semibold text-[#1C211D]">
            Grainfree Table
          </p>
          <p className="text-xs text-[#5C655E]">Preparing your household kitchen...</p>
        </div>
      </div>
    );
  }

  if (!user || !householdId) {
    return <OnboardingView />;
  }

  return <AppShell />;
}

export default function HomePage() {
  return (
    <ErrorBoundary>
      <FirebaseProvider>
        <GrainfreeAppRouter />
      </FirebaseProvider>
    </ErrorBoundary>
  );
}
