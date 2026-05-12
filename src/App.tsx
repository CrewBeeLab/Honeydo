/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';

import Todos from '@/pages/Todos';
import AgentWorkspace from '@/pages/AgentWorkspace';
import Council from '@/pages/Council';
import Docs from '@/pages/Docs';
import Settings from '@/pages/Settings';
import DevUiLab from '@/pages/DevUiLab';

export default function App() {
  return (
    <Router>
      <AppShell>
        <Routes>
          <Route path="/" element={<Navigate to="/todos" replace />} />
          <Route path="/todos" element={<Todos />} />
          <Route path="/agent" element={<AgentWorkspace />} />
          <Route path="/council" element={<Council />} />
          <Route path="/docs" element={<Docs />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/dev/ui-lab" element={<DevUiLab />} />
          <Route path="*" element={<div className="p-8 text-[var(--text-muted)]">Page not found or under construction</div>} />
        </Routes>
      </AppShell>
    </Router>
  );
}
