import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AppProvider } from './context/AppContext';
import './styles/base.css';
import './styles/overlays.css';
import './styles/home.css';
import './styles/home2.css';
import './styles/workspace.css';
import './styles/workspace2.css';
import './styles/sprites.css';
import './styles/pages.css';
import './styles/agents.css';
import './styles/upgrade.css';

const basename = import.meta.env.BASE_URL.replace(/\/+$/, '') || '/';

createRoot(document.getElementById('root')!).render(
  <BrowserRouter basename={basename}>
    <AppProvider>
      <App />
    </AppProvider>
  </BrowserRouter>,
);
