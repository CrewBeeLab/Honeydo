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
          <div className="pb-logo-mark">
            <img src="/PlanBeeIcon.png" alt="PlanBee Logo" className="w-full h-full object-cover rounded-[7px]" />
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
