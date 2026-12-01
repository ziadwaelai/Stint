import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/bricolage-grotesque/wdth.css';
import '@fontsource/instrument-sans/400.css';
import '@fontsource/instrument-sans/500.css';
import '@fontsource/instrument-sans/600.css';
import '@fontsource/instrument-sans/700.css';
import './styles.css';

// Each window loads only the code it needs: the floating timer skips the main app and vice versa.
const App = lazy(() => import('./App.jsx'));
const Mini = lazy(() => import('./components/Mini.jsx'));
const Alert = lazy(() => import('./components/Alert.jsx'));

const Screen = { '#mini': Mini, '#alert': Alert }[window.location.hash] ?? App;
createRoot(document.getElementById('root')).render(
  <Suspense fallback={null}>
    <Screen />
  </Suspense>,
);
