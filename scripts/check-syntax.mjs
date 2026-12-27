import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';

for (const dir of ['src', 'assets', 'qa', 'scripts', '.']) {
  for (const path of readdirSync(dir, { withFileTypes: true })) {
    if (path.isFile() && /\.m?js$/.test(path.name)) execFileSync(process.execPath, ['--check', dir + '/' + path.name], { stdio: 'inherit' });
  }
}
