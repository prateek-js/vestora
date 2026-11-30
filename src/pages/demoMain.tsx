import { createRoot } from 'react-dom/client';
import DemoApp from '../demo/DemoApp';
import '../demo/demo.css';
import { initAnalytics } from '../utils/analytics';

initAnalytics();

createRoot(document.getElementById('root')!).render(<DemoApp />);
