import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Bell, Moon, Sun, Monitor } from 'lucide-react';
import { useAppStore } from '@/store';
import { useDocsQuery } from '@/features/docs/hooks';
import { useTodosQuery } from '@/features/todos/hooks';

export function Topbar() {
  const { theme, toggleTheme } = useAppStore();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const trimmedSearch = search.trim();
  const todosQuery = useTodosQuery(trimmedSearch ? { search: trimmedSearch, status: "active,in_progress,waiting,done,archived", limit: 4 } : { limit: 4 })
  const docsQuery = useDocsQuery(trimmedSearch)
  const todos = useMemo(() => trimmedSearch ? (todosQuery.data ?? []).slice(0, 4) : [], [todosQuery.data, trimmedSearch])
  const docs = useMemo(() => trimmedSearch ? (docsQuery.data ?? []).slice(0, 4) : [], [docsQuery.data, trimmedSearch])
  const hasResults = todos.length > 0 || docs.length > 0

  function submitSearch(target: "todos" | "docs" = "todos") {
    if (!trimmedSearch) return
    const query = new URLSearchParams({ search: trimmedSearch }).toString()
    navigate(target === "docs" ? `/docs?${query}` : `/todos?${query}`)
    setSearch("")
  }

  return (
    <header className="honeydo-topbar shrink-0 justify-between">
      <div className="flex-1 max-w-[620px]">
        <div className="honeydo-search relative">
          <Search size={16} />
          <input 
            type="text" 
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault()
                submitSearch("todos")
              }
            }}
            placeholder="Search Todos, Docs, or commands..." 
            className="flex-1 bg-transparent border-none outline-none text-sm text-[var(--honeydo-text-primary)] placeholder-[var(--honeydo-text-faint)]"
            aria-label="Search Todos and Docs"
          />
          {trimmedSearch && (
            <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-40 rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--surface-1)] p-2 shadow-[var(--shadow-card)]">
              <div className="mb-2 flex items-center justify-between gap-2 px-2 py-1 text-[11px] uppercase tracking-wider text-[var(--text-tertiary)]">
                <span>Global search</span>
                <div className="flex gap-1 normal-case tracking-normal">
                  <button type="button" onClick={() => submitSearch("todos")} className="rounded-md px-2 py-1 text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]">Todos</button>
                  <button type="button" onClick={() => submitSearch("docs")} className="rounded-md px-2 py-1 text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]">Docs</button>
                </div>
              </div>
              {todosQuery.isLoading || docsQuery.isLoading ? <div className="px-2 py-3 text-xs text-[var(--text-muted)]">Searching Todos and Docs...</div> : !hasResults ? <div className="px-2 py-3 text-xs text-[var(--text-muted)]">No Todo or Doc matches. Press Enter to open Todo search.</div> : (
                <div className="grid gap-2 md:grid-cols-2">
                  <SearchGroup title="Todos">
                    {todos.map((todo) => <SearchResultButton key={todo.id} title={todo.title} meta={`${todo.status} · ${todo.priority.code} · ${todo.type?.name ?? "No type"}`} onClick={() => submitSearch("todos")} />)}
                    {todos.length === 0 && <EmptySearchResult label="No Todo matches" />}
                  </SearchGroup>
                  <SearchGroup title="Docs">
                    {docs.map((doc) => <SearchResultButton key={doc.id} title={doc.title} meta={`${doc.source} · ${doc.date}`} onClick={() => { navigate(`/docs?${new URLSearchParams({ search: trimmedSearch, docId: doc.id }).toString()}`); setSearch("") }} />)}
                    {docs.length === 0 && <EmptySearchResult label="No Doc matches" />}
                  </SearchGroup>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      
      <div className="flex items-center gap-4">
        <button
          onClick={toggleTheme}
          className="flex items-center justify-center p-1.5 rounded-md text-[var(--honeydo-text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--honeydo-text-primary)] transition-colors h-8 w-8"
          aria-label="Cycle theme: dark, light, system"
          title="Cycle theme: dark / light / system"
        >
          {theme === 'dark' ? <Sun size={16} /> : theme === 'light' ? <Monitor size={16} /> : <Moon size={16} />}
        </button>
        <button className="flex items-center justify-center p-1.5 rounded-md text-[var(--honeydo-text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--honeydo-text-primary)] transition-colors h-8 w-8">
          <Bell size={16} />
        </button>
        <div className="relative w-8 h-8 rounded-full bg-[var(--surface-2)] border border-[var(--honeydo-border-subtle)] flex items-center justify-center text-[var(--honeydo-text-secondary)] font-bold text-xs shadow-sm">
          JD
          <span className="absolute right-0 bottom-0 w-2 h-2 rounded-full bg-[var(--honeydo-success)] border border-[var(--surface-1)]" />
        </div>
      </div>
    </header>
  );
}

function SearchGroup({ title, children }: { title: string; children: ReactNode }) {
  return <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-2)] p-2"><div className="mb-1 px-1 text-[11px] font-medium text-[var(--text-muted)]">{title}</div><div className="space-y-1">{children}</div></div>
}

function SearchResultButton({ title, meta, onClick }: { title: string; meta: string; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="block w-full rounded-md px-2 py-1.5 text-left hover:bg-[var(--surface-hover)]"><div className="truncate text-xs text-[var(--text-primary)]">{title}</div><div className="truncate text-[11px] text-[var(--text-tertiary)]">{meta}</div></button>
}

function EmptySearchResult({ label }: { label: string }) {
  return <div className="px-2 py-2 text-[11px] text-[var(--text-tertiary)]">{label}</div>
}
