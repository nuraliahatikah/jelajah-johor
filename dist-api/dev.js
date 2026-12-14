/** Local dev API server (no Vercel needed): node dist-api/dev.cjs */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { handleApi } from './api.js';
const PORT = process.env.PORT || 3001;
const MIME = {
    '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon', '.json': 'application/json',
};
http.createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }
    // static file serving for local dev
    const urlPath = (req.url ?? '/').split('?')[0];
    if (!urlPath.startsWith('/api/')) {
        const file = path.join(process.cwd(), 'public', urlPath === '/' ? 'index.html' : urlPath);
        if (fs.existsSync(file) && fs.statSync(file).isFile()) {
            res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] ?? 'text/plain' });
            res.end(fs.readFileSync(file));
            return;
        }
    }
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
        let parsed = {};
        try {
            parsed = body ? JSON.parse(body) : {};
        }
        catch { /* empty */ }
        const token = req.headers.authorization?.replace(/^Bearer\s+/i, '') ?? null;
        const response = await handleApi({
            method: req.method ?? 'GET',
            path: req.url?.split('?')[0] ?? '/api/',
            body: parsed,
            token,
            query: Object.fromEntries(new URLSearchParams(req.url?.split('?')[1] ?? '')),
        });
        res.writeHead(response?.status ?? 404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(response?.json ?? { error: 'Not found' }));
    });
}).listen(PORT, () => console.log(`Jelajah Johor API (demo) on http://localhost:${PORT}`));
