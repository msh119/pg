import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Suppress benign third-party/cross-origin "Script error." references coming from embedded TradingView scripts
if (typeof window !== 'undefined') {
  window.onerror = function (message, source, lineno, colno, error) {
    const msg = String(message).toLowerCase();
    if (
      msg.includes('script error') || 
      (source && source.includes('tradingview')) ||
      !source
    ) {
      return true; // Prevents the reporting/bubbling of benign third-party errors
    }
    return false;
  };

  window.addEventListener('error', (event) => {
    const msg = String(event.message).toLowerCase();
    if (msg.includes('script error') || !event.filename || event.filename.includes('tradingview')) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);

  window.addEventListener('unhandledrejection', (event) => {
    if (event.reason && (String(event.reason).includes('tradingview') || String(event.reason).includes('Script error'))) {
      event.preventDefault();
      event.stopPropagation();
    }
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
