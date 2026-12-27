// Docs checker: backticked paths, relative Markdown links and `bun run` script names in
// AGENTS.md, README.md and docs/**, plus a size ceiling and a check that every live document is
// named in the document map in AGENTS.md.
//
// This is a starting point owned by the repository that copies it. Adapt the ignored paths and
// limits to the project. Keep it self-contained: it has to run through `bun run docs:check` from
// this repository alone.
//
// A specification is written before the files it names exist, so missing paths in `docs/specs/`
// are warnings. Everywhere else they are errors. Retired documents are deleted, not archived.
import { readFileSync } from "node:fs";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";

const ROOT = resolve(process.cwd());

const KNOWN_EXTENSIONS = new Set([
	".ts",
	".js",
	".svelte",
	".md",
	".json",
	".tsx",
	".jsx",
	".css",
	".html",
	".yaml",
	".yml",
	".toml",
	".txt",
	".gitignore",
	".env",
	".sql",
	".svg",
	".png",
	".jpg",
	".webmanifest",
	".lock"
]);

// Generated/tool paths excluded from path checks. dist/ is tracked on main for GitHub installs but remains
// generated package output rather than documentation.
const IGNORED_PATH_PREFIXES = ["build/", "build-pages/", "dist/", ".svelte-kit/", "data/", "node_modules/", ".agents/"];

// Files a project ignores on purpose, so a fresh checkout never has them, yet the documentation names them.
// `.env` is the one every project has: it holds local secrets and is never committed (AGENTS.md).
const IGNORED_LOCAL_FILES = new Set([".env", "svelte.config.js"]);

const FILES_TO_CHECK = ["AGENTS.md", "README.md", ...docsMarkdownFiles()];

function docsMarkdownFiles(): string[] {
	const docs = resolve(ROOT, "docs");
	const out: string[] = [];
	walk(docs, out);
	return out.map((p) => p.slice(ROOT.length + 1));
}

function walk(dir: string, out: string[]): void {
	const entries = require("node:fs").readdirSync(dir);
	for (const entry of entries) {
		const full = resolve(dir, entry);
		if (require("node:fs").statSync(full).isDirectory()) {
			walk(full, out);
		} else if (entry.endsWith(".md")) {
			out.push(full);
		}
	}
}

const PACKAGE = JSON.parse(readFileSync(resolve(ROOT, "package.json"), "utf8"));
const SCRIPTS = new Set(Object.keys(PACKAGE.scripts ?? {}));

// Non-file paths that appear as inline code and are ignored.
const IGNORE_RE = [
	/^@/, // scoped package name (@sveltejs/mcp)
	/^\$/, // SvelteKit alias ($app/server)
	/:\/\//, // URL (http://, https://)
	/<[^>]*>/, // placeholder (<domain>, <file>)
	/[*?]/, // glob pattern
	/^Path=\/$/, // cookie attribute (Path=/)
	/^Europe\/Berlin$/, // IANA time zone
	/^oven\/bun$/, // Docker image
	/^\// // absolute/URL paths (/manifest.webmanifest, /data, /api, /login)
];

function isIgnored(code: string): boolean {
	return IGNORE_RE.some((re) => re.test(code));
}

function isIgnoredPath(code: string): boolean {
	return IGNORED_PATH_PREFIXES.some((prefix) => code.startsWith(prefix));
}

function hasKnownExtension(code: string): boolean {
	const dot = code.lastIndexOf(".");
	if (dot < 0) return false;
	const ext = code.slice(dot);
	return KNOWN_EXTENSIONS.has(ext);
}

const PATH_PREFIX_RE =
	/^(?:\.\/|\.\.\/|src\/|app\/|docs\/|static\/|public\/|scripts\/|drizzle\/|migrations\/|tests\/|test\/|e2e\/|\.github\/|\.agents\/|package\.json|tsconfig\.json|vite\.config\.ts|svelte\.config\.js|playwright\.config\.ts|drizzle\.config\.ts|Dockerfile|compose\.ya?ml|docker-compose\.yml|AGENTS\.md|README\.md|CLAUDE\.md|\.env|\.gitignore|\.prettierignore|bun\.lock|data\/|build\/|build-pages\/|node_modules\/|\.svelte-kit\/)/;

function isPathCandidate(code: string): boolean {
	if (code.trim() === "" || /\s/.test(code)) return false;
	if (!PATH_PREFIX_RE.test(code)) return false;
	return code.includes("/") || hasKnownExtension(code);
}

interface ErrorEntry {
	file: string;
	line: number;
	code: string;
	message: string;
}

const errors: ErrorEntry[] = [];
const warnings: ErrorEntry[] = [];

/**
 * A specification is written before the files it names exist, so a missing path is a reminder for the work,
 * not a broken document.
 */
function isDraftFile(file: string): boolean {
	return file.startsWith("docs/specs/");
}

function lineNoAt(text: string, index: number): number {
	return text.slice(0, index).split(/\r?\n/).length;
}

function checkInlineCode(text: string, file: string): void {
	const inlineRe = /`([^`]+)`/g;
	for (let m = inlineRe.exec(text); m !== null; m = inlineRe.exec(text)) {
		const span = m[1];
		const start = m.index;
		const lineNo = lineNoAt(text, start);
		for (const token of span.split(/\s+/)) {
			if (!isPathCandidate(token)) continue;
			if (isIgnored(token)) continue;
			if (isIgnoredPath(token)) continue;
			if (IGNORED_LOCAL_FILES.has(token)) continue;
			if (!existsSync(resolve(ROOT, token))) {
				const entry = { file, line: lineNo, code: token, message: "Path does not exist" };
				if (isDraftFile(file)) warnings.push(entry);
				else errors.push(entry);
			}
		}
	}
}

function checkBunRunCommands(text: string, file: string): void {
	const runRe = /bun\s+run\s+([^\s`]+)/g;
	for (let m = runRe.exec(text); m !== null; m = runRe.exec(text)) {
		const script = m[1];
		const lineNo = lineNoAt(text, m.index);
		if (!SCRIPTS.has(script)) {
			errors.push({
				file,
				line: lineNo,
				code: `bun run ${script}`,
				message: `Script '${script}' is not in package.json`
			});
		}
	}
}

const LINK_RE = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;

function isLinkCandidate(target: string): boolean {
	if (target.startsWith("#")) return false; // in page anchor
	if (target.startsWith("/")) return false; // absolute or URL path
	if (target.includes("://")) return false; // external URL
	if (target.startsWith("mailto:")) return false;
	if (/<[^>]*>/.test(target)) return false; // placeholder
	if (/[*?]/.test(target)) return false; // glob
	if (isIgnoredPath(target)) return false;
	return target.includes("/") || hasKnownExtension(target);
}

/** Relative Markdown links must point at something that exists, next to the file or below it. */
function checkMarkdownLinks(text: string, file: string): void {
	const baseDir = resolve(ROOT, dirname(file));
	for (let m = LINK_RE.exec(text); m !== null; m = LINK_RE.exec(text)) {
		const target = m[1];
		if (!isLinkCandidate(target)) continue;
		const path = target.split("#")[0].replace(/^\.\//, "");
		if (path === "") continue;
		const lineNo = lineNoAt(text, m.index);
		if (!existsSync(resolve(baseDir, path))) {
			const entry = { file, line: lineNo, code: target, message: "Link target does not exist" };
			if (isDraftFile(file)) warnings.push(entry);
			else errors.push(entry);
		}
	}
}

/**
 * A ceiling is the only thing that stops a document growing one paragraph at a time, and growth is what
 * turns a page a reader can use into one they skip. The number is generous on purpose: the point is to
 * catch a runaway, not to trim a careful document.
 */
// Active specifications share this 800-line ceiling with long documents; there is no lower spec-specific
// limit (the ceiling is at least 500 and nothing lower).
const MAX_LINES = 800;

function checkSize(text: string, file: string): void {
	const lines = text.split("\n").length;
	if (lines > MAX_LINES) {
		errors.push({
			file,
			line: 1,
			code: `${lines} lines`,
			message: `Document is over the ${MAX_LINES} line ceiling`
		});
	}
}

/**
 * Every document in `docs/` is named in the map in AGENTS.md, or nobody knows it exists. The specs
 * directory is one entry in that map rather than one per specification.
 */
function checkDocumentMap(): void {
	const agents = readFileSync(resolve(ROOT, "AGENTS.md"), "utf8");
	for (const file of FILES_TO_CHECK) {
		if (!file.startsWith("docs/") || isDraftFile(file)) continue;
		if (!agents.includes(file)) {
			errors.push({
				file: "AGENTS.md",
				line: 1,
				code: file,
				message: "Document is missing from the document map"
			});
		}
	}
}

function checkFile(file: string): void {
	const text = readFileSync(resolve(ROOT, file), "utf8");
	checkInlineCode(text, file);
	checkBunRunCommands(text, file);
	checkMarkdownLinks(text, file);
	checkSize(text, file);
}

for (const file of FILES_TO_CHECK) {
	checkFile(file);
}

checkDocumentMap();

if (warnings.length > 0) {
	console.warn(`docs:check: ${warnings.length} warning(s) found (a path in a specification may be a file not written yet):`);
	for (const w of warnings) {
		console.warn(`  ${w.file}:${w.line} - \`${w.code}\` (${w.message})`);
	}
}

if (errors.length > 0) {
	console.error(`docs:check: ${errors.length} error(s) found:`);
	for (const e of errors) {
		console.error(`  ${e.file}:${e.line} - \`${e.code}\` (${e.message})`);
	}
	process.exit(1);
}

console.log(
	`docs:check: OK (${FILES_TO_CHECK.length} files checked, ${warnings.length} warning(s), no errors)`
);
