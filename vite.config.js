import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The game server in development (another port if 3005 is taken: DOMINION_SERVER_PORT)
const GAME_SERVER = `http://localhost:${process.env.DOMINION_SERVER_PORT || 3005}`;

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
                    // The effects engine stays with client/fx/stage.ts, loaded after the board
                    if (/node_modules[\\/](pixi\.js|@pixi)[\\/]/.test(id)) return undefined;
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
            '/card-images': GAME_SERVER,
            '/card-image-versions': GAME_SERVER,
            '/sounds/gen': GAME_SERVER,
            '/voices': GAME_SERVER,
            '/api': GAME_SERVER,
            '/socket.io': {
                target: GAME_SERVER,
                ws: true,
                changeOrigin: true
            }
        }
    },
});
