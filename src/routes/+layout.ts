// The demo routes rely on WebGL, Web Audio and browser pre-analysis, loaded cooperatively without route top-level await.
// All demo routes are prerendered as static shells for the GitHub Pages build.
export const ssr = false;
export const prerender = true;
// Static hosts (including GitHub Pages) serve directory index files reliably: `/route/` maps to
// `route/index.html` while `/route` redirects to the canonical trailing slash. Keeping the same rule in
// dev/preview/e2e avoids a host-specific trailing-slash mismatch.
export const trailingSlash = 'always';
