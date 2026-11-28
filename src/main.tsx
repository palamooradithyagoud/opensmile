import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { SimPreview } from './pages/SimPreview.tsx';
import './index.css';

const isSimPreview =
  typeof window !== 'undefined' && window.location.pathname.startsWith('/sim-preview');

createRoot(document.getElementById('root')!).render(
  <StrictMode>{isSimPreview ? <SimPreview /> : <App />}</StrictMode>,
);
