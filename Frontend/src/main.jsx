import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { config } from 'zod';
import 'leaflet/dist/leaflet.css';
import './index.css';
import App from './App.jsx';
import { setupMockAdapter } from './api/mock/mockAdapter.js';

// The security policy (vercel.json) forbids generating code at runtime, which Zod does for speed
config({ jitless: true });

// Install mock adapter before anything renders
setupMockAdapter();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
