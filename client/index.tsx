import React from 'react';
import ReactDOM from 'react-dom/client';
import { AppV2 } from './AppV2';
import { installTouchGestures } from './utils/device';
import { installTheme } from './utils/preferences';
import './styles/phone.css';
// Last, so that it wins over the default look when <html data-theme="medieval">
import './styles/theme-medieval.css';
import './styles/table-medieval.css';
import './styles/windows-medieval.css';
import './styles/herald-medieval.css';
import './styles/lieu-medieval.css';
import './styles/accueil-medieval.css';

const root = document.getElementById('root');
if (!root) throw new Error('Root element not found');

installTouchGestures();
installTheme();

ReactDOM.createRoot(root).render(
    <React.StrictMode>
        <AppV2 />
    </React.StrictMode>
);
