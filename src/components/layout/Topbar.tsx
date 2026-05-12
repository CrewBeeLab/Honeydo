import React from 'react';
import { Search, Bell, Moon, Sun } from 'lucide-react';
import { useAppStore } from '@/store';

export function Topbar() {
  const { theme, toggleTheme } = useAppStore();

  return (
    <header className="pb-topbar shrink-0 justify-between">
      <div className="flex-1 max-w-[620px]">
        <div className="pb-search">
          <Search size={16} />
          <input 
            type="text" 
            placeholder="Search tasks, ideas, or commands..." 
            className="flex-1 bg-transparent border-none outline-none text-sm text-[var(--pb-text-primary)] placeholder-[var(--pb-text-faint)]"
          />
        </div>
      </div>
      
      <div className="flex items-center gap-4">
        <button
          onClick={toggleTheme}
          className="flex items-center justify-center p-1.5 rounded-md text-[var(--pb-text-secondary)] hover:bg-[rgba(248,235,215,0.035)] hover:text-[var(--pb-text-primary)] transition-colors h-8 w-8"
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
        <button className="flex items-center justify-center p-1.5 rounded-md text-[var(--pb-text-secondary)] hover:bg-[rgba(248,235,215,0.035)] hover:text-[var(--pb-text-primary)] transition-colors h-8 w-8">
          <Bell size={16} />
        </button>
        <div className="relative w-8 h-8 rounded-full bg-[rgba(16,24,32,0.96)] border border-[var(--pb-border-subtle)] flex items-center justify-center text-[var(--pb-text-secondary)] font-bold text-xs shadow-sm">
          JD
          <span className="absolute right-0 bottom-0 w-2 h-2 rounded-full bg-[var(--pb-success)] border border-[rgba(5,8,11,0.78)]" />
        </div>
      </div>
    </header>
  );
}
