import React from 'react';
import ReactDOM from 'react-dom/client';

import { SessionProvider } from './providers/SessionProvider';
import { ToastProvider } from './providers/ToastProvider';
import { AppRouter } from './AppRouter';

import './styles/index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ToastProvider>
      <SessionProvider>
        <AppRouter />
      </SessionProvider>
    </ToastProvider>
  </React.StrictMode>
);
