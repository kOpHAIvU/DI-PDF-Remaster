import ReactDOM from 'react-dom/client';

import App from './App';
import { initI18n } from './localization';
import reportWebVitals from './reportWebVitals';
import './index.css';

const root = ReactDOM.createRoot(document.getElementById('root') as HTMLElement);

// Load translations before the first render so no raw keys flash on screen.
void initI18n().finally(() => {
  root.render(<App />);
});

reportWebVitals();
