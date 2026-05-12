import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAppStore } from '@/store';
import { 
  CheckSquare, 
  Lightbulb, 
  MessageSquare,
  FileText,
  Settings,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export function Sidebar() {
  const { sidebarOpen } = useAppStore();

  if (!sidebarOpen) return null;

  return (
    <aside className="w-64 border-r border-[var(--border-subtle)] bg-[var(--panel-sidebar)] flex flex-col h-full overflow-y-auto shrink-0 relative z-[2]">
      <div className="p-6 flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg border border-[var(--border-default)] bg-[var(--surface-1)] flex items-center justify-center text-[var(--accent-strong)] font-bold">
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path d="M10 12a2 2 0 100-4 2 2 0 000 4z"/><path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd"/></svg>
        </div>
        <span className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">PlanBee</span>
      </div>

      <nav className="flex-1 px-4 space-y-1.5 mt-4">
        <NavItem to="/todos" icon={CheckSquare} label="Todos" />
        <NavItem to="/agent" icon={MessageSquare} label="Agent" />
        <NavItem to="/council" icon={Lightbulb} label="Council" />
        <NavItem to="/docs" icon={FileText} label="Docs" />
      </nav>

      <div className="p-4 border-t border-[var(--border-hairline)] space-y-2">
        <NavItem to="/settings" icon={Settings} label="Settings" />
        <div className="text-[11px] flex items-center gap-2 text-[var(--text-muted)] mt-2 opacity-80">
          <div className="w-1.5 h-1.5 rounded-full bg-[var(--success)] opacity-70"></div>
          Agent Connected
        </div>
      </div>
    </aside>
  );
}

function NavItem({ to, icon: Icon, label, badge }: { to: string, icon: React.ElementType, label: string, badge?: number }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) => cn(
        "flex h-10 items-center gap-3 px-3.5 rounded-[var(--radius-control)] text-sm transition-colors relative group",
        isActive 
          ? "bg-[var(--nav-active-bg)] text-[var(--text-primary)] font-medium shadow-[inset_2px_0_0_var(--accent)]"
          : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
      )}
    >
      {({ isActive }) => (
        <>
          {isActive && <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[2px] h-5 bg-[var(--accent)] rounded-r-md" />}
          <Icon size={18} className={isActive ? "text-[var(--accent)]" : "text-[var(--text-tertiary)] group-hover:text-[var(--text-secondary)]"} />
          <span className="flex-1">{label}</span>
          {badge !== undefined && badge > 0 && (
            <span className="bg-[var(--accent-soft)] text-[var(--accent)] text-xs py-0.5 px-2 rounded-full font-medium border border-[var(--accent-border)]">
              {badge}
            </span>
          )}
        </>
      )}
    </NavLink>
  );
}
