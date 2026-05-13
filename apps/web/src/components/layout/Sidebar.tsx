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
import { MAIN_PRODUCT_ROUTES, SETTINGS_ROUTE } from '@/config/product-shell';

const navIcons = {
  Todos: CheckSquare,
  Agent: MessageSquare,
  Council: Lightbulb,
  Docs: FileText,
  Settings,
} as const;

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
        {MAIN_PRODUCT_ROUTES.map((route) => (
          <NavItem key={route.path} to={route.path} icon={navIcons[route.label]} label={route.label} />
        ))}
      </nav>

      <div className="p-4 border-t border-[var(--pb-border-hairline)] space-y-2">
        <NavItem to={SETTINGS_ROUTE.path} icon={navIcons.Settings} label={SETTINGS_ROUTE.label} />
        <div className="text-[11px] flex items-center gap-2 text-[var(--pb-text-muted)] mt-2 opacity-80">
          <div className="w-1.5 h-1.5 rounded-full bg-[var(--pb-success)] opacity-70"></div>
          Agent Connected
        </div>
      </div>
    </aside>
  );
}

function NavItem({ to, icon: Icon, label, badge }: { key?: React.Key, to: string, icon: React.ElementType, label: string, badge?: number }) {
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
            <span className="bg-[var(--accent-soft)] text-[var(--pb-honey-text)] text-xs py-0.5 px-2 rounded-full font-medium border border-[var(--accent-border)]">
              {badge}
            </span>
          )}
        </>
      )}
    </NavLink>
  );
}
