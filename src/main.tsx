import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './fonts';
import 'katex/dist/katex.min.css';
import './styles.css';
import { lazy, Suspense } from 'react';
import App from './App';

// a detached panel window (desktop) renders only that panel
const DetachedAi = lazy(() => import('./ui/DetachedAi'));
const detached = /(^|[#&])window=ai\b/.test(location.hash);
createRoot(document.getElementById('root')!).render(<StrictMode>{detached ? <Suspense fallback={null}><DetachedAi /></Suspense> : <App />}</StrictMode>);
