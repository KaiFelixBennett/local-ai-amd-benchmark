import './styles.css';
import { App } from './ui/App';

function boot(): void {
  try {
    const app = new App();
    if (import.meta.env.DEV) {
      (window as unknown as { __moorland?: unknown }).__moorland = app;
    }
  } catch (error) {
    console.error('Moorland Mayhem konnte nicht gestartet werden.', error);
    const fallback = document.createElement('pre');
    fallback.style.cssText =
      'position:fixed;inset:0;z-index:999;display:flex;align-items:center;justify-content:center;padding:24px;background:#0b1210;color:#ffd6cc;font:14px/1.5 monospace;white-space:pre-wrap;text-align:center';
    fallback.textContent = `Moorland Mayhem konnte nicht gestartet werden.\n\n${String(error)}`;
    document.body.appendChild(fallback);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
