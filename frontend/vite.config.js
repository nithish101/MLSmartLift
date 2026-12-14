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
                // React and Mantine change far less often than the app, so keep
                // them in chunks that stay cached between deploys. Everything else
                // (including the lazily loaded charts) is left to Rollup: a
                // catch-all vendor chunk would pull the charts back into the
                // first load.
                manualChunks(id) {
                    if (!id.includes('node_modules')) return undefined;
                    if (/[/\\]node_modules[/\\](react|react-dom|scheduler)[/\\]/.test(id)) return 'react';
                    if (id.includes('@mantine/core') || id.includes('@mantine/hooks') || id.includes('@floating-ui')) {
                        return 'mantine';
                    }
                    return undefined;
                },
            },
        },
    },
});
