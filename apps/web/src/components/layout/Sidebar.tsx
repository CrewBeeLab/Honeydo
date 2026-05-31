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
      <aside className="honeydo-sidebar w-64 flex flex-col h-full overflow-y-auto shrink-0 relative z-[2]">
        <div className="honeydo-sidebar-logo">
          <div className="honeydo-logo-mark">
            <img src="/HoneydoIcon.png" alt="Honeydo Logo" className="w-full h-full object-cover rounded-[7px]" />
          </div>
          <span>Honeydo</span>
        </div>

      <nav className="honeydo-nav flex-1 px-2">
        {MAIN_PRODUCT_ROUTES.map((route) => (
          <NavItem key={route.path} to={route.path} icon={navIcons[route.label]} label={route.label} />
        ))}
      </nav>

      <div className="p-4 border-t border-[var(--honeydo-border-hairline)] space-y-2">
        <NavItem to={SETTINGS_ROUTE.path} icon={navIcons.Settings} label={SETTINGS_ROUTE.label} />
        <div className="text-[11px] flex items-center gap-2 text-[var(--honeydo-text-muted)] mt-2 opacity-80">
          <div className="w-1.5 h-1.5 rounded-full bg-[var(--honeydo-success)] opacity-70"></div>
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
        "honeydo-nav-item group",
        isActive && "active"
      )}
      data-active={({ isActive }: { isActive: boolean }) => isActive}
    >
      {({ isActive }) => (
        <>
          <Icon size={18} className={isActive ? "text-[var(--honeydo-honey-300)]" : "text-[var(--honeydo-text-subtle)] group-hover:text-[var(--honeydo-text-secondary)]"} />
          <span className="flex-1 text-sm font-medium">{label}</span>
          {badge !== undefined && badge > 0 && (
            <span className="bg-[var(--accent-soft)] text-[var(--honeydo-honey-text)] text-xs py-0.5 px-2 rounded-full font-medium border border-[var(--accent-border)]">
              {badge}
            </span>
          )}
        </>
      )}
    </NavLink>
  );
}
