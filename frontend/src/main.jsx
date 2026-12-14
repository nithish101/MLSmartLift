import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import '@fontsource-variable/inter';
import './mantine.css';
import '@mantine/charts/styles.css';
import '@mantine/notifications/styles.css';
import './index.css';
import { cssVariablesResolver, theme } from './theme';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
    <StrictMode>
        <MantineProvider theme={theme} cssVariablesResolver={cssVariablesResolver} defaultColorScheme="dark">
            <App />
        </MantineProvider>
    </StrictMode>,
);
