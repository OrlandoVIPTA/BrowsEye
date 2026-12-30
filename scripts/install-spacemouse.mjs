import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const root = process.argv[2];
if (!root) throw new Error('Usage: node scripts/install-spacemouse.mjs <extracted SDK directory>');
const name = '3dconnexion.module.min.js';
const runtime = await readFile(join(root, 'web', '3DconnexionJS', 'build', name));
const expected = '9a0c5f1a3e4971ce6e39782bf8c1a67cdf1ecfbb025568a7fcdb8dc05a4847b9';
if (createHash('sha256').update(runtime).digest('hex') !== expected) {
  throw new Error('Expected unmodified 3DconnexionJS from 3DxWare SDK 4.0.6 r22071.');
}
const out = new URL('../public/vendor/3dconnexion/', import.meta.url);
await mkdir(out, { recursive: true });
await writeFile(new URL(name, out), runtime);
console.log('3DconnexionJS ready locally. Rebuild BrowsEye for private testing.');
