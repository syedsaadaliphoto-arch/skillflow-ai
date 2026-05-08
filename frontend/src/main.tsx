import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './i18n';
import './index.css';
import App from './App';
import { AuthProvider } from './stores/AuthContext';
import { ContentProvider } from './stores/ContentContext';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ContentProvider>
      <AuthProvider>
        <App />
      </AuthProvider>
    </ContentProvider>
  </StrictMode>,
);
