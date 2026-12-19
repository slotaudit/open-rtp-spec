// Copies the normative schema from the repository root into the package before tests and packing.
import fs from 'node:fs';
fs.mkdirSync(new URL('../schema/', import.meta.url), { recursive: true });
fs.copyFileSync(new URL('../../schema/rtp-disclosure.schema.json', import.meta.url), new URL('../schema/rtp-disclosure.schema.json', import.meta.url));
