import React from 'react';
import { Search, Bell, Moon, Sun } from 'lucide-react';
import { useAppStore } from '@/store';

export function Topbar() {
  const { theme, toggleTheme } = useAppStore();

  return (
    <header className="h-16 border-b border-[var(--border-hairline)] [background:var(--panel-topbar)] backdrop-blur-xl flex items-center justify-between px-10 sticky top-0 z-10 shrink-0">
      <div className="flex-1 max-w-[560px]">
        <div className="relative group">
          <Search size={16} className="absolute inset-y-0 left-0 pl-3 flex items-center text-[var(--text-muted)] h-full transition-colors group-focus-within:text-[var(--text-secondary)]" />
          <input 
            type="text" 
            placeholder="Search tasks, ideas, or commands..." 
            className="block h-[38px] w-full bg-[var(--search-bg)] border border-[var(--border-default)] rounded-[14px] pl-10 pr-3 text-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] focus:outline-none focus:border-[var(--focus-border)] focus:ring-2 focus:ring-[var(--focus-ring)] transition-colors text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
        </div>
      </div>
      
      <div className="flex items-center gap-4">
        <button
          onClick={toggleTheme}
          className="flex items-center justify-center p-1.5 rounded-md text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] transition-colors h-8 w-8"
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
        <button className="flex items-center justify-center p-1.5 rounded-md text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] transition-colors h-8 w-8">
          <Bell size={16} />
        </button>
        <div className="relative w-8 h-8 rounded-full bg-[var(--surface-2)] border border-[var(--border-default)] flex items-center justify-center text-[var(--text-secondary)] font-bold text-xs shadow-sm">
          JD
          <span className="absolute right-0 bottom-0 w-2 h-2 rounded-full bg-[var(--success)] border border-[var(--panel-topbar)]" />
        </div>
      </div>
    </header>
  );
}
