import { createRoot } from 'react-dom/client';
import { polyfillCountryFlagEmojis } from 'country-flag-emoji-polyfill';
import App from './App';
import './styles.css';

polyfillCountryFlagEmojis();

createRoot(document.getElementById('root')!).render(<App />);
