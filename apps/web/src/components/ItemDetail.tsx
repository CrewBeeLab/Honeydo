import React from 'react';
import { useAppStore } from '@/store';
import { Button } from '@/components/ui/button';
import { Clock, Tag, Folder, Sparkles, Link2 } from 'lucide-react';

export function ItemDetail() {
  const { selectedItem } = useAppStore();

  if (!selectedItem) return <div className="p-4 text-sm text-[var(--text-muted)]">Select an item to view details</div>;

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-3">
           <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--surface-3)] text-[var(--text-secondary)] border border-[var(--border-default)] uppercase tracking-wider font-medium">
             {selectedItem.status}
           </span>
           {selectedItem.createdVia === 'agent' && (
             <span className="text-[10px] text-[var(--text-secondary)] font-medium flex items-center gap-1 border border-[var(--border-default)] px-2 py-0.5 rounded bg-[var(--surface-1)] uppercase tracking-wider">
                  <Sparkles size={10} className="text-[var(--pb-honey-strong)]" /> Agent
             </span>
           )}
        </div>
        <h2 className="text-lg font-semibold text-[var(--text-primary)] leading-snug tracking-tight">{selectedItem.title}</h2>
      </div>

      <div className="space-y-4">
        {selectedItem.priority && (
          <div className="flex items-center gap-3 text-sm">
            <div className="w-24 text-[13px] text-[var(--text-muted)] flex items-center gap-2">
              <span className={`w-1.5 h-1.5 rounded-full ${selectedItem.priority.code === 'P1' ? 'bg-[var(--accent)] shadow-[0_0_12px_var(--accent-glow)]' : 'bg-[var(--text-muted)]'}`} />
              Priority
            </div>
            <span className="text-[14px] text-[var(--text-primary)]">{selectedItem.priority.name}</span>
          </div>
        )}
        
        {selectedItem.category && (
          <div className="flex items-center gap-3 text-sm">
            <div className="w-24 text-[13px] text-[var(--text-muted)] flex items-center gap-2">
              <Folder size={14} />
              Category
            </div>
            <span className="text-[14px] text-[var(--text-primary)]">{selectedItem.category.name}</span>
          </div>
        )}

        {selectedItem.dueAt && (
          <div className="flex items-center gap-3 text-sm">
            <div className="w-24 text-[13px] text-[var(--text-muted)] flex items-center gap-2">
              <Clock size={14} />
              Due Date
            </div>
            <span className="text-[14px] text-[var(--text-primary)]">{new Date(selectedItem.dueAt).toLocaleDateString()}</span>
          </div>
        )}
      </div>

      {selectedItem.description && (
        <div className="pt-4 border-t border-[var(--border-subtle)]">
          <h3 className="text-[11px] font-medium text-[var(--text-tertiary)] uppercase tracking-wider mb-2">Description</h3>
          <p className="text-[14px] text-[var(--text-secondary)] whitespace-pre-wrap leading-relaxed">{selectedItem.description}</p>
        </div>
      )}

      {selectedItem.sourceRawText && (
        <div className="pt-4 border-t border-[var(--border-subtle)]">
          <h3 className="text-[11px] font-medium text-[var(--text-tertiary)] uppercase tracking-wider mb-2">Source Context</h3>
          <div className="bg-[var(--surface-1)] border border-[var(--border-default)] p-3 rounded-[var(--radius-md)] text-[13px] text-[var(--text-secondary)] leading-relaxed italic">
            "{selectedItem.sourceRawText}"
          </div>
          <button className="text-[12px] text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors mt-2 text-left">View full source document</button>
        </div>
      )}
    </div>
  );
}
