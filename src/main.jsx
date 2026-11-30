import { createRoot } from 'react-dom/client';
import '@fontsource-variable/bricolage-grotesque/wdth.css';
import '@fontsource/instrument-sans/400.css';
import '@fontsource/instrument-sans/500.css';
import '@fontsource/instrument-sans/600.css';
import '@fontsource/instrument-sans/700.css';
import './styles.css';
import App from './App.jsx';
import Mini from './components/Mini.jsx';

const isMini = window.location.hash === '#mini';
createRoot(document.getElementById('root')).render(isMini ? <Mini /> : <App />);
