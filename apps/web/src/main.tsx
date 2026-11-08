import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './flutter/FlutterApp';
import './flutter/flutter.css';
import './flutter/activities.css';
import './flutter/parity.css';
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
