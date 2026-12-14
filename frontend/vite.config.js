import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
    plugins: [react()],
    test: {
        environment: 'jsdom',
        setupFiles: './src/test/setup.js',
        css: false,
        restoreMocks: true,
    },
    build: {
        rollupOptions: {
            output: {
                // Vendor code changes far less often than the app, so keep it in
                // separate chunks that stay cached between deploys.
                manualChunks(id) {
                    if (!id.includes('node_modules')) return undefined;
                    if (id.includes('recharts') || id.includes('d3-') || id.includes('@mantine/charts')) {
                        return 'charts';
                    }
                    if (id.includes('@mantine') || id.includes('@floating-ui')) return 'mantine';
                    if (id.includes('@tabler')) return 'icons';
                    if (/[/\\]node_modules[/\\](react|react-dom|scheduler)[/\\]/.test(id)) return 'react';
                    return 'vendor';
                },
            },
        },
    },
});
