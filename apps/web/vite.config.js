import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { darkTheme } from './darkTheme';
// @ts-expect-error Local Node build helper.
import { catalogs, packageCourse } from './materials.mjs';
export default defineConfig({
    plugins: [
        react(),
        tailwindcss(),
        {
            name: 'course-materials',
            writeBundle: packageCourse,
            configureServer(server) {
                server.middlewares.use((req, res, next) => {
                    const request = req;
                    const path = request.url?.split('?')[0] || '';
                    if (/^\/trial\/[^/]+\.mp3$/.test(path) &&
                        !/^\/trial\/(w([0-9]|[12][0-9])|s[0-2])\.mp3$/.test(path)) {
                        res.statusCode = 404;
                        res.end();
                        return;
                    }
                    if (Object.prototype.hasOwnProperty.call(catalogs, path)) {
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify(catalogs[path]));
                        return;
                    }
                    if (/^\/(trial|members\/audio)\/[wsdx]\d+\.mp3$/.test(path))
                        request.url = '/audio/' + path.split('/').pop();
                    next();
                });
            },
        },
    ],
    css: {
        postcss: { plugins: [darkTheme()] },
    },
    server: {
        port: 5173,
        host: '0.0.0.0',
    },
});
