import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { PageHeader } from '@/components/layout/PageHeader';
import { WorkbenchLayout } from '@/components/layout/WorkbenchLayout';

export default function Settings() {
  return (
    <WorkbenchLayout className="max-w-4xl" header={<PageHeader title="Settings" />}>
       <div className="space-y-8 pb-10">
         <section>
            <h2 className="text-[11px] font-medium text-[var(--text-tertiary)] uppercase tracking-wider mb-4 border-b border-[var(--border-subtle)] pb-2">User Profile</h2>
            <Card className="p-6">
              <div className="flex items-center gap-4">
                 <div className="relative w-16 h-16 rounded-full bg-[var(--surface-hover)] border border-[var(--border-default)] flex items-center justify-center text-[var(--text-secondary)] text-xl font-bold">
                   JD
                    <span className="absolute right-1 bottom-1 w-3 h-3 rounded-full bg-[var(--success)] border border-[var(--surface-1)]" />
                 </div>
                 <div>
                   <div className="font-semibold text-[15px] tracking-tight">Jane Doe</div>
                   <div className="text-[13px] text-[var(--text-secondary)]">jane.doe@example.com</div>
                 </div>
              </div>
            </Card>
         </section>
         
         <section>
            <h2 className="text-[11px] font-medium text-[var(--text-tertiary)] uppercase tracking-wider mb-4 border-b border-[var(--border-subtle)] pb-2">Agent Preferences</h2>
            <Card className="p-6 space-y-4">
               <div>
                  <div className="font-medium text-[14px] mb-1">Default AI Model</div>
                  <div className="text-[13px] text-[var(--text-muted)] mb-3">Select the primary model used for generating tasks and conclusions.</div>
                   <select className="bg-[var(--input-bg)] border border-[var(--border-default)] rounded-[var(--radius-control)] px-3 py-1.5 text-sm outline-none text-[var(--text-primary)] focus:border-[var(--accent-border)] focus:ring-2 focus:ring-[var(--focus-ring)] transition-colors">
                    <option>Gemini 1.5 Pro</option>
                    <option>Gemini 1.5 Flash</option>
                  </select>
               </div>
            </Card>
         </section>

         <section>
             <h2 className="text-[11px] font-medium text-[var(--text-tertiary)] uppercase tracking-wider mb-4 border-b border-[var(--border-subtle)] pb-2">Advanced Options</h2>
            <Card className="p-6">
               <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium text-[14px] text-[var(--text-primary)] mb-1">Developer Mode</div>
                    <div className="text-[13px] text-[var(--text-muted)]">Enable advanced local agent tools, packages, and debugging features.</div>
                  </div>
                  <div className="relative inline-block w-10 mr-2 align-middle select-none transition duration-200 ease-in">
                     <Checkbox name="toggle" id="toggle" className="toggle-checkbox absolute block h-5 w-5 rounded-full border-4 bg-[var(--surface-3)]" />
                    <label htmlFor="toggle" className="toggle-label block overflow-hidden h-5 rounded-full bg-[var(--surface-hover)] cursor-pointer"></label>
                  </div>
               </div>
            </Card>
         </section>
       </div>
    </WorkbenchLayout>
  );
}
