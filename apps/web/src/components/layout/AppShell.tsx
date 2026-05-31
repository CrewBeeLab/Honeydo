import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { getEffectiveTheme, useAppStore } from '@/store';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TodoDetailPanel } from '@/components/product/todo/TodoDetailPanel';
import AgentWorkspace from '@/pages/AgentWorkspace';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { theme, rightPanelOpen, rightPanelContent, closeRightPanel } = useAppStore();
  const location = useLocation();

  useEffect(() => {
    document.documentElement.dataset.theme = getEffectiveTheme(theme);
    if (theme !== 'system') return;
    const media = window.matchMedia?.('(prefers-color-scheme: light)');
    if (!media) return;
    const syncSystemTheme = () => {
      document.documentElement.dataset.theme = getEffectiveTheme('system');
    };
    media.addEventListener?.('change', syncSystemTheme);
    return () => media.removeEventListener?.('change', syncSystemTheme);
  }, [theme]);

  useEffect(() => {
    closeRightPanel();
  }, [location.pathname, closeRightPanel]);

  return (
    <div className="honeydo-app flex h-screen w-full overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar />
        <main className="flex-1 overflow-auto flex relative bg-transparent">
          <div className="flex-1 min-w-0 relative z-[1]">
            {children}
          </div>
          
          {rightPanelOpen && (
            <>
              {/* Optional backdrop on smaller screens */}
              <div 
                className="fixed inset-0 bg-[var(--overlay-scrim)] z-20 xl:hidden transition-opacity"
                onClick={closeRightPanel} 
              />
              <div className="absolute right-0 top-0 bottom-0 z-30 w-full sm:w-[480px] lg:w-[520px] border-l border-[var(--border-default)] bg-[var(--surface-1)] flex flex-col shadow-[var(--shadow-side-panel)] transition-transform duration-300">
                <div className="h-16 border-b border-[var(--border-default)] flex items-center justify-between px-6 shrink-0 bg-[var(--surface-1)]">
                  <h3 className="font-semibold text-sm flex items-center gap-2">
                    {rightPanelContent === 'agent' && <span className="text-[var(--honeydo-honey-strong)] font-mono">{'>_'} Agent</span>}
                    {rightPanelContent === 'detail' && 'Item Details'}
                    {rightPanelContent === 'review' && 'Duplicate Review'}
                  </h3>
                  <Button variant="ghost" size="icon" onClick={closeRightPanel} className="-mr-2 h-8 w-8 text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                    <X size={18} />
                  </Button>
                </div>
                <div className="flex-1 flex flex-col min-h-0">
                  {rightPanelContent === 'agent' && <AgentWorkspace compact={true} />}
                  {rightPanelContent === 'detail' && <div className="p-6 overflow-y-auto h-full"><TodoDetailPanel /></div>}
                  {rightPanelContent === 'review' && <div className="p-6 text-sm text-[var(--text-muted)]">Select a duplicate check item</div>}
                </div>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
