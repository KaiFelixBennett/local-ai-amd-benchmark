import './ui/styles/base.css';
import './ui/styles/menus.css';
import './ui/styles/hud.css';
import './ui/styles/screens.css';
import './ui/styles/meta.css';
import { App } from './app/App';

const app = new App();
app.start();

if (import.meta.env.DEV || new URLSearchParams(window.location.search).has('e2e')) {
  // Handy for manual testing in the browser console and for automated browser tests.
  Object.assign(window, { featherstorm: app });
}
