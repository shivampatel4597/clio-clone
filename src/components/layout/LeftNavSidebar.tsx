import React, { useState } from 'react';
import {
  Briefcase,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Clock,
  Contact,
  FolderOpen,
  Landmark,
  LayoutDashboard,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Settings,
  Target,
} from 'lucide-react';
import { useCalendar } from '../../context/CalendarContext';

export type NavSectionId =
  | 'dashboard'
  | 'contacts'
  | 'leads'
  | 'matters'
  | 'tasks'
  | 'calendar'
  | 'documents'
  | 'communications'
  | 'activities'
  | 'billings'
  | 'accounts';

interface LeftNavSidebarProps {
  activeNav: NavSectionId;
  onSelectNav: (id: NavSectionId) => void;
  onOpenSettings: () => void;
}

export const LeftNavSidebar: React.FC<LeftNavSidebarProps> = ({
  activeNav,
  onSelectNav,
  onOpenSettings,
}) => {
  const { pushToast } = useCalendar();
  const [collapsed, setCollapsed] = useState(false);
  const [opsExpanded, setOpsExpanded] = useState(true);

  const coreItems: { id: NavSectionId; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'contacts', label: 'Contacts', icon: <Contact className="h-4 w-4" /> },
    { id: 'leads', label: 'Leads', icon: <Target className="h-4 w-4" /> },
    { id: 'matters', label: 'Matters', icon: <Briefcase className="h-4 w-4" /> },
    { id: 'tasks', label: 'Tasks', icon: <CheckSquare className="h-4 w-4" /> },
    { id: 'calendar', label: 'Calendar', icon: <CalendarDays className="h-4 w-4" /> },
  ];

  const operationsItems: { id: NavSectionId; label: string; icon: React.ReactNode }[] = [
    { id: 'documents', label: 'Documents', icon: <FolderOpen className="h-4 w-4" /> },
    { id: 'communications', label: 'Communications', icon: <MessageSquare className="h-4 w-4" /> },
    { id: 'activities', label: 'Activities', icon: <Clock className="h-4 w-4" /> },
    { id: 'billings', label: 'Billings', icon: <Receipt className="h-4 w-4" /> },
    { id: 'accounts', label: 'Accounts', icon: <Landmark className="h-4 w-4" /> },
  ];

  const implementedViews = new Set<NavSectionId>([
    'dashboard',
    'contacts',
    'matters',
    'tasks',
    'calendar',
    'activities',
  ]);

  const handleClick = (id: NavSectionId) => {
    if (implementedViews.has(id)) {
      onSelectNav(id);
      return;
    }
    const labelMap: Record<NavSectionId, string> = {
      dashboard: 'Dashboard',
      contacts: 'Contacts',
      leads: 'Leads',
      matters: 'Matters',
      tasks: 'Tasks',
      calendar: 'Calendar',
      documents: 'Documents',
      communications: 'Communications',
      activities: 'Activities',
      billings: 'Billings',
      accounts: 'Accounts',
    };
    pushToast('info', `${labelMap[id]} module is outside the active Calendar scope.`);
  };

  const renderNavButton = (item: { id: NavSectionId; label: string; icon: React.ReactNode }) => {
    const isActive = activeNav === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleClick(item.id)}
        title={collapsed ? item.label : undefined}
        className={`group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left font-display text-[13.5px] transition ${
          isActive
            ? 'bg-[#1550db] font-semibold text-white shadow-sm'
            : 'font-medium text-slate-300 hover:bg-[#132d63] hover:text-white'
        } ${collapsed ? 'justify-center px-0' : ''}`}
      >
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md transition ${
            isActive
              ? 'bg-white/20 text-white'
              : 'text-blue-200/80 group-hover:text-white'
          }`}
        >
          {item.icon}
        </span>
        {!collapsed && <span className="truncate">{item.label}</span>}
      </button>
    );
  };

  return (
    <nav
      aria-label="Primary navigation"
      className={`no-print flex shrink-0 flex-col justify-between border-r border-[#163269] bg-[#0a1f4b] px-2.5 py-3 text-slate-100 transition-all duration-150 select-none ${
        collapsed ? 'w-16' : 'w-56'
      }`}
    >
      <div className="space-y-2 overflow-y-auto pr-0.5">
        {!collapsed && (
          <div className="px-2.5 pb-0.5 text-[10.5px] font-bold uppercase tracking-[0.09em] text-blue-300/75">
            Practice Flow
          </div>
        )}
        <div className="space-y-0.5">{coreItems.map((it) => renderNavButton(it))}</div>

        <div className="border-t border-[#17356e] pt-2.5">
          {!collapsed ? (
            <button
              type="button"
              onClick={() => setOpsExpanded((v) => !v)}
              className="mb-1 flex w-full items-center justify-between rounded px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.09em] text-blue-300/75 hover:text-white"
            >
              <span>Records & Finance</span>
              {opsExpanded ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
            </button>
          ) : (
            <div className="mb-1 text-center text-[9px] font-bold uppercase text-blue-300/70">
              Ops
            </div>
          )}

          {(opsExpanded || collapsed) && (
            <div className="space-y-0.5">{operationsItems.map((it) => renderNavButton(it))}</div>
          )}
        </div>
      </div>

      {/* Bottom Controls: Settings + Collapse Toggle */}
      <div className="space-y-1 border-t border-[#17356e] pt-2.5">
        <button
          type="button"
          onClick={onOpenSettings}
          title={collapsed ? 'Settings' : 'Firm & Calendar Settings'}
          className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 font-display text-[13.5px] font-medium text-slate-300 transition hover:bg-[#132d63] hover:text-white ${
            collapsed ? 'justify-center px-0' : ''
          }`}
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center text-emerald-300">
            <Settings className="h-4 w-4" />
          </span>
          {!collapsed && <span className="truncate">Settings</span>}
        </button>

        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label="Toggle navigation"
          className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-blue-200/80 transition hover:bg-[#132d63] hover:text-white ${
            collapsed ? 'justify-center px-0' : ''
          }`}
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center">
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </span>
          {!collapsed && <span>Collapse sidebar</span>}
        </button>
      </div>
    </nav>
  );
};
