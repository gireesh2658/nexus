import React from 'react';
import { Sidebar } from './Sidebar';

interface AppLayoutProps {
  children: React.ReactNode;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ children }) => {
  const isCompact = (() => {
    try {
      const saved = localStorage.getItem('nexus_appearance_prefs');
      return saved ? Boolean(JSON.parse(saved).compactDensity) : false;
    } catch {
      return false;
    }
  })();

  return (
    <div
      data-compact={isCompact ? 'true' : 'false'}
      className="relative min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)]"
    >
      <div className="flex min-h-screen">
        <Sidebar />

        <main className="flex-1 md:ml-16 lg:ml-52 min-w-0 pt-14 md:pt-0 pb-20 md:pb-8">
          <div className={`mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 w-full ${isCompact ? 'py-4 lg:py-6' : 'py-6 lg:py-10'}`}>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};
