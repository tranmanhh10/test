import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';

await mkdir('dist/server', { recursive: true });
await mkdir('dist/.openai', { recursive: true });
await cp('src', 'dist/server', { recursive: true });
await cp('.openai/hosting.json', 'dist/.openai/hosting.json');

const { records } = JSON.parse(await readFile('seed/v2.json', 'utf8'));
await writeFile('dist/server/cms-seed.js', 'export const records = ' + JSON.stringify(records.filter(record => record.kind !== 'copy')) + ';\n');

const mockups = (await readdir('assets/mockups')).filter((name) => name.endsWith('.webp')).sort();
const photos = (await readdir('assets/photos')).filter(name => /\.(avif|webp)$/.test(name)).sort();
const certificates = (await readdir('assets/accreditation')).filter(name => name.endsWith('.webp')).sort();
const assetNames = [
  'site.css', 'site.js', 'admin.css', 'admin.js',
  ...mockups.map(name => 'mockups/' + name),
  ...photos.map(name => 'photos/' + name),
  ...certificates.map(name => 'accreditation/' + name)
];
const assets = Object.fromEntries(await Promise.all(assetNames.map(async (name) => [name, (await readFile('assets/' + name)).toString('base64')])));
const revisions = Object.fromEntries(Object.entries(assets).map(([name, data]) => [name, createHash('sha256').update(data).digest('hex').slice(0, 12)]));
await writeFile('dist/server/asset-bundle.js', 'export const assets = ' + JSON.stringify(assets) + ';\nexport const revisions = ' + JSON.stringify(revisions) + ';\n');
console.log('Built Sites Worker with self-hosted assets.');
