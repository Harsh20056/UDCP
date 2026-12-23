import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import './index.css';
import App from './App.jsx';
import { ENV } from './config/env.js';

const render = () => createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// The sample data is only downloaded when it is switched on, and must be ready before the first request
if (ENV.USE_MOCK) {
  import('./api/mock/mockAdapter.js').then(({ setupMockAdapter }) => {
    setupMockAdapter();
    render();
  });
} else {
  render();
}
