import React from 'react';
import ReactDOM from 'react-dom/client';
import { AppV2 } from './AppV2';
import { installTouchGestures } from './utils/device';
import './styles/phone.css';

const root = document.getElementById('root');
if (!root) throw new Error('Root element not found');

installTouchGestures();

ReactDOM.createRoot(root).render(
    <React.StrictMode>
        <AppV2 />
    </React.StrictMode>
);
