import React from 'react';
import ReactDOM from 'react-dom/client';
import './lib/styles/particle-ui-theme.css';
import './lib/styles/particle-ui.css';
import './site/site.css';
import App from './site/App';
import { commitTheme } from './lib';

// Restore persisted theme before first paint (Obsidian Dark is the default).
let saved: string | null = null;
try {
  saved = window.localStorage.getItem('pu-theme');
} catch {
  /* storage unavailable */
}
commitTheme(saved === 'light' ? 'light' : 'dark');
document.body.classList.add('pui-docs');

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);