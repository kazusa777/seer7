import { createServer } from 'node:http';
import { readFile, realpath, stat } from 'node:fs/promises';
import { resolve, relative, isAbsolute, extname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const MIME = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
    '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.ico': 'image/x-icon',
    '.woff': 'font/woff', '.woff2': 'font/woff2', '.wasm': 'application/wasm',
    '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8',
};

export function createDevServer(root = ROOT, mintmarkDirectory = resolve(root, 'data/mintmarks')) {
    return createServer(async (request, response) => {
        try {
            if (!['GET', 'HEAD'].includes(request.method)) return response.writeHead(405, { Allow: 'GET, HEAD' }).end();
            const pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
            const parts = pathname.split('/').filter(Boolean);
            if (parts.some(part => part.startsWith('.') || part.includes('\\'))) return response.writeHead(403).end();
            const name = parts.length ? parts.join('/') : 'index.html';
            if (!(parts.length <= 1 && /\.(html|ico|txt|xml)$/.test(name))
                && !['css', 'js', 'assets', 'data'].includes(parts[0])) return response.writeHead(403).end();
            const isMintmark = parts[0] === 'data' && parts[1] === 'mintmarks';
            const base = isMintmark ? mintmarkDirectory : root;
            const file = await realpath(resolve(base, isMintmark ? parts.slice(2).join('/') : name));
            const rel = relative(await realpath(base), file);
            if (rel.startsWith('..') || isAbsolute(rel)) return response.writeHead(403).end();
            const info = await stat(file);
            const etag = `W/"${info.size.toString(16)}-${Math.trunc(info.mtimeMs).toString(16)}"`;
            const headers = { 'Content-Type': MIME[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', ETag: etag };
            if (request.headers['if-none-match'] === etag) return response.writeHead(304, headers).end();
            const body = request.method === 'HEAD' ? undefined : await readFile(file);
            response.writeHead(200, { ...headers, 'Content-Length': info.size });
            response.end(request.method === 'HEAD' ? undefined : body);
        } catch (error) {
            response.writeHead(error instanceof URIError ? 400 : error.code === 'ENOENT' || error.code === 'EISDIR' ? 404 : 500).end();
        }
    });
}

