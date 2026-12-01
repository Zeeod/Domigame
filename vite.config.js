import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
    plugins: [react()],
    root: '.', // Ensure root is set correctly
    publicDir: 'client/public', // Serve card images from client/public
    build: {
        // The libraries chunk (React, animations, sockets) is ~570 kB minified, ~180 kB gzipped
        chunkSizeWarningLimit: 700,
        rollupOptions: {
            output: {
                // Libraries / game engine and cards / interface: the browser keeps the parts an update doesn't touch
                manualChunks(id) {
                    if (id.includes('node_modules')) return 'vendor';
                    // The rules themselves are only needed by the tutorial: they come with it, when it is opened
                    if (/[\\/]shared[\\/]cards[\\/]/.test(id)) return 'engine';
                    return undefined;
                },
            },
        },
    },
    server: {
        port: 3000,
        hmr: true,
        proxy: {
            // Card images come from the game server, which also serves the ones added in data/card-images
            '/card-images': 'http://localhost:3005',
            '/api': 'http://localhost:3005',
            '/socket.io': {
                target: 'http://localhost:3005',
                ws: true,
                changeOrigin: true
            }
        }
    },
});
