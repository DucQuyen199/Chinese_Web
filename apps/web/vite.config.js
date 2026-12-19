import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { darkTheme } from './darkTheme';
export default defineConfig({
    plugins: [react(), tailwindcss()],
    css: { postcss: { plugins: [darkTheme()] } },
    server: {
        port: 5173,
        host: '0.0.0.0',
        fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/catalog/**/*.json'] },
    },
});
