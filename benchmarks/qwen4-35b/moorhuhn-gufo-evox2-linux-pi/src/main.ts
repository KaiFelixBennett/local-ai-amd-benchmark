/** Entry point: boots the App once the DOM is ready. */
import { App } from './app/App';
import './ui/style.css';

function boot(): void {
  const uiRoot = document.getElementById('ui-root');
  if (!uiRoot) {
    console.error('Missing #ui-root element');
    return;
  }
  new App(uiRoot);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
