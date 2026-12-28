import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AiConnect } from '@tensorpass/aiconnect';
import { AiConnectProvider } from '@tensorpass/aiconnect-react';
import '@fontsource-variable/archivo';
import '@fontsource/courier-prime';
import '@tensorpass/aiconnect-react/styles.css';
import './styles.css';
import { App } from './App.tsx';

// The site key is public. Without one the page still works with AI Wallet and with OpenRouter.
const client = new AiConnect({
  siteKey: import.meta.env.VITE_TENSORPASS_SITE_KEY || undefined,
  signInCallback: new URL('./callback.html', document.baseURI).pathname,
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AiConnectProvider client={client} locale="en">
      <App />
    </AiConnectProvider>
  </StrictMode>,
);
