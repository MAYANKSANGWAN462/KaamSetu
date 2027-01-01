import React from 'react';
import ReactDOM from 'react-dom/client';
import { GoogleOAuthProvider } from '@react-oauth/google';
import App from './App';
import NoInternet from './components/common/NoInternet';
import { startLanguage } from './i18n';
import './styles/index.css';

const root = ReactDOM.createRoot(document.getElementById('root'));

// The language comes first, so the first thing on the screen is already in it
startLanguage().then(
  () => root.render(
    <React.StrictMode>
      <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID}>
        <App />
      </GoogleOAuthProvider>
    </React.StrictMode>
  ),
  (error) => {
    console.error('[language] not loaded:', error);
    root.render(<NoInternet />);
  }
);
