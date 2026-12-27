import { existsSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { PAGES_BASE, PAGES_OUT_DIR } from './pages-artifact.js';

export interface PagesPreviewOptions {
	root?: string;
	base?: string;
	port?: number;
	hostname?: string;
}

const MIME_TYPES: Record<string, string> = {
	'.css': 'text/css; charset=utf-8',
	'.html': 'text/html; charset=utf-8',
	'.js': 'text/javascript; charset=utf-8',
	'.json': 'application/json; charset=utf-8',
	'.m4a': 'audio/mp4',
	'.mp3': 'audio/mpeg',
	'.mp4': 'video/mp4',
	'.png': 'image/png',
	'.svg': 'image/svg+xml',
	'.txt': 'text/plain; charset=utf-8'
};

function normalizeBase(input: string): string {
	const trimmed = input.replace(/^\/+|\/+$/g, '');
	return trimmed ? `/${trimmed}` : '';
}

function contentType(filePath: string, fallback: string): string {
	const dot = filePath.lastIndexOf('.');
	const extension = dot >= 0 ? filePath.slice(dot).toLowerCase() : '';
	return MIME_TYPES[extension] ?? fallback;
}

function isFile(filePath: string): boolean {
	return existsSync(filePath) && statSync(filePath).isFile();
}

/**
 * Serve a built static Pages artifact under its base path with static-host semantics matching GitHub Pages:
 * exact files, directory index files (`route/` -> `route/index.html`) with a 301 redirect from `route` to the
 * trailing slash, and `404.html` for unknown paths. It intentionally does not map extensionless URLs to
 * sibling `.html` files, so missing directory-index routes fail locally instead of being masked.
 */
export function startPagesPreview(options: PagesPreviewOptions = {}) {
	const root = resolve(options.root ?? PAGES_OUT_DIR);
	const base = normalizeBase(options.base ?? PAGES_BASE);
	const hostname = options.hostname ?? '127.0.0.1';
	const requestedPort = options.port ?? 4174;
	const indexFile = resolve(root, 'index.html');
	const fallbackFile = resolve(root, '404.html');

	if (!isFile(indexFile) || !isFile(fallbackFile)) {
		throw new Error(
			`Missing static Pages build in ${root}; run \`bun run build:pages\` first.`
		);
	}

	function isWithinRoot(filePath: string): boolean {
		return filePath.startsWith(`${root}${sep}`);
	}

	const server = Bun.serve({
		hostname,
		port: requestedPort,
		fetch(request) {
			const url = new URL(request.url);
			const origin = url.origin;
			if (request.method !== 'GET' && request.method !== 'HEAD') {
				return new Response('Method Not Allowed', { status: 405 });
			}

			let pathname: string;
			try {
				pathname = decodeURIComponent(url.pathname);
			} catch {
				return new Response('Bad Request', { status: 400 });
			}

			if (pathname === '/') {
				return Response.redirect(`${origin}${base}/${url.search}`, 301);
			}
			if (base && pathname === base) {
				return Response.redirect(`${origin}${base}/${url.search}`, 301);
			}
			if (!pathname.startsWith(`${base}/`)) {
				return new Response('Not Found', { status: 404 });
			}

			const relativePath = pathname.slice(base.length + 1);
			const exactPath = relativePath ? resolve(root, relativePath) : null;
			let filePath: string;
			let status: number;

			if (exactPath && isWithinRoot(exactPath) && isFile(exactPath)) {
				filePath = exactPath;
				status = 200;
			} else {
				const indexCandidate = resolve(root, relativePath, 'index.html');
				if (isWithinRoot(indexCandidate) && isFile(indexCandidate)) {
					if (!pathname.endsWith('/')) {
						return Response.redirect(`${origin}${url.pathname}/${url.search}`, 301);
					}
					filePath = indexCandidate;
					status = 200;
				} else {
					filePath = fallbackFile;
					status = 404;
				}
			}

			const file = Bun.file(filePath);
			const size = statSync(filePath).size;
			const type = contentType(filePath, file.type || 'application/octet-stream');
			const headers = new Headers({
				'content-type': type,
				'accept-ranges': 'bytes'
			});
			if (status === 200) {
				headers.set(
					'cache-control',
					relativePath.startsWith('_app/immutable/')
						? 'public, max-age=31536000, immutable'
						: 'no-cache'
				);
			} else {
				headers.set('cache-control', 'no-cache');
			}

			if (status === 200) {
				const range = request.headers.get('range');
				const match = range ? /^bytes=(\d*)-(\d*)$/.exec(range) : null;
				if (match) {
					const [, rawStart, rawEnd] = match;
					let start: number;
					let end: number;
					if (rawStart === '' && rawEnd !== '') {
						const suffix = Number(rawEnd);
						start = Math.max(0, size - suffix);
						end = size - 1;
					} else {
						start = Number(rawStart || 0);
						end = rawEnd === '' ? size - 1 : Math.min(Number(rawEnd), size - 1);
					}
					if (
						!Number.isFinite(start) ||
						!Number.isFinite(end) ||
						start > end ||
						start >= size
					) {
						return new Response(null, {
							status: 416,
							headers: { 'content-range': `bytes */${size}` }
						});
					}
					headers.set('content-range', `bytes ${start}-${end}/${size}`);
					headers.set('content-length', String(end - start + 1));
					return new Response(
						request.method === 'HEAD' ? null : file.slice(start, end + 1),
						{
							status: 206,
							headers
						}
					);
				}
			}

			headers.set('content-length', String(size));
			return new Response(request.method === 'HEAD' ? null : file, { status, headers });
		}
	});

	const port = server.port;
	if (port === undefined) {
		void server.stop(true);
		throw new Error('Could not determine preview server port.');
	}

	return {
		server,
		port,
		base,
		url: `http://${hostname}:${port}${base}/`,
		close: () => server.stop(true)
	};
}

if (import.meta.main) {
	const preview = startPagesPreview({ port: Number(process.env.PORT ?? 4174) });
	console.log(`Kymo Pages preview: ${preview.url}`);
}
