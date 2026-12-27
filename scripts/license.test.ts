import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

const LICENSE_URL = new URL('../LICENSE', import.meta.url);

test('LICENSE carries the MIT copyright line as UTF-8', () => {
	const text = readFileSync(LICENSE_URL, 'utf8');
	expect(text).toContain('MIT License\n\nCopyright (c) 2026 Niklas Kühtmann\n');
	const bytes = readFileSync(LICENSE_URL);
	expect(bytes.includes(Buffer.from('Copyright (c) 2026 Niklas Kühtmann\n', 'utf8'))).toBe(true);
	expect(
		bytes.includes(Buffer.from([0x4b, 0xc3, 0xbc, 0x68, 0x74, 0x6d, 0x61, 0x6e, 0x6e]))
	).toBe(true);
	expect(text).not.toContain('\uFFFD');
});
