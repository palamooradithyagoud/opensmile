import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { SimulatorView } from './SimulatorView.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SimulatorView />
  </StrictMode>,
);
