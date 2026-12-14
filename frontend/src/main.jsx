import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import '@fontsource-variable/inter';
import '@mantine/core/styles.css';
import '@mantine/charts/styles.css';
import '@mantine/notifications/styles.css';
import './index.css';
import { theme } from './theme';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
    <StrictMode>
        <MantineProvider theme={theme} defaultColorScheme="dark">
            <Notifications position="top-center" />
            <App />
        </MantineProvider>
    </StrictMode>,
);
