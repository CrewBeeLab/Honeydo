import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { AppQueryProvider } from './lib/query-client.tsx';
import { getEffectiveTheme, type ThemeMode } from './store.ts';

const storedTheme = window.localStorage.getItem('honeydo-theme') ?? window.localStorage.getItem('planbee-theme');
const initialTheme: ThemeMode = storedTheme === 'light' || storedTheme === 'dark' || storedTheme === 'system'
  ? storedTheme
  : 'system';
document.documentElement.dataset.theme = getEffectiveTheme(initialTheme);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppQueryProvider>
      <App />
    </AppQueryProvider>
  </StrictMode>,
);
