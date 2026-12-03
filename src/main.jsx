import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import App from './App.jsx';
import ErrorBoundary from './components/errors/ErrorBoundary';
import { AppProvider } from './context/AppContext';
import { I18nProvider } from './i18n';
import './styles/tokens.css';
import './styles/base.css';
import './components/motion/motion.css';
import './components/ui/ui.css';
import './components/market/market.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
    <I18nProvider>
      <AppProvider>
        {/* reducedMotion="user": transforms are skipped when the OS asks for less motion */}
        <MotionConfig reducedMotion="user">
          <App />
        </MotionConfig>
      </AppProvider>
    </I18nProvider>
    </ErrorBoundary>
  </StrictMode>
);
