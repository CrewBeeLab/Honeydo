import { create } from 'zustand';
import { WorkItem } from './types';

export type ThemeMode = 'dark' | 'light' | 'system';
export type EffectiveThemeMode = 'dark' | 'light';

interface AppState {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  rightPanelOpen: boolean;
  rightPanelContent: 'agent' | 'detail' | 'review' | null;
  selectedItem: WorkItem | null;
  openAgentPanel: () => void;
  openItemDetail: (item: WorkItem) => void;
  updateSelectedItem: (item: WorkItem) => void;
  closeRightPanel: () => void;
}

const getInitialTheme = (): ThemeMode => {
  if (typeof window === 'undefined') return 'dark';
  const stored = window.localStorage.getItem('honeydo-theme') ?? window.localStorage.getItem('planbee-theme');
  if (stored === 'light' || stored === 'dark' || stored === 'system') return stored;
  return 'system';
};

export const getEffectiveTheme = (theme: ThemeMode): EffectiveThemeMode => {
  if (theme === 'system') return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  return theme;
};

export const useAppStore = create<AppState>((set) => ({
  theme: getInitialTheme(),
  setTheme: (theme) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('honeydo-theme', theme);
    }
    set({ theme });
  },
  toggleTheme: () => set((state) => {
    const theme = state.theme === 'dark' ? 'light' : state.theme === 'light' ? 'system' : 'dark';
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('honeydo-theme', theme);
    }
    return { theme };
  }),
  sidebarOpen: true,
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  rightPanelOpen: false,
  rightPanelContent: null,
  selectedItem: null,
  openAgentPanel: () => set({ rightPanelOpen: true, rightPanelContent: 'agent', selectedItem: null }),
  openItemDetail: (item) => set({ rightPanelOpen: true, rightPanelContent: 'detail', selectedItem: item }),
  updateSelectedItem: (item) => set({ selectedItem: item }),
  closeRightPanel: () => set({ rightPanelOpen: false, rightPanelContent: null, selectedItem: null }),
}));
