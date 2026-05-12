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
    <aside className="pb-sidebar w-64 flex flex-col h-full overflow-y-auto shrink-0 relative z-[2]">
      <div className="pb-sidebar-logo">
        <div className="pb-logo-mark flex items-center justify-center">
          <svg className="w-4 h-4 text-[#121B25]" fill="currentColor" viewBox="0 0 20 20"><path d="M10 12a2 2 0 100-4 2 2 0 000 4z"/><path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd"/></svg>
        </div>
        <span>PlanBee</span>
      </div>

      <nav className="pb-nav flex-1 px-2">
        <NavItem to="/todos" icon={CheckSquare} label="Todos" />
        <NavItem to="/agent" icon={MessageSquare} label="Agent" />
        <NavItem to="/council" icon={Lightbulb} label="Council" />
        <NavItem to="/docs" icon={FileText} label="Docs" />
      </nav>

      <div className="p-4 border-t border-[var(--pb-border-hairline)] space-y-2">
        <NavItem to="/settings" icon={Settings} label="Settings" />
        <div className="text-[11px] flex items-center gap-2 text-[var(--pb-text-muted)] mt-2 opacity-80">
          <div className="w-1.5 h-1.5 rounded-full bg-[var(--pb-success)] opacity-70"></div>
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
        "pb-nav-item group",
        isActive && "active"
      )}
      data-active={({ isActive }: { isActive: boolean }) => isActive}
    >
      {({ isActive }) => (
        <>
          <Icon size={18} className={isActive ? "text-[var(--pb-honey-300)]" : "text-[var(--pb-text-subtle)] group-hover:text-[var(--pb-text-secondary)]"} />
          <span className="flex-1 text-sm font-medium">{label}</span>
          {badge !== undefined && badge > 0 && (
            <span className="bg-[rgba(255,178,31,0.13)] text-[var(--pb-honey-text)] text-xs py-0.5 px-2 rounded-full font-medium border border-[rgba(255,178,31,0.26)]">
              {badge}
            </span>
          )}
        </>
      )}
    </NavLink>
  );
}
