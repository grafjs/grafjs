import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const buildDirectory = dirname(fileURLToPath(import.meta.url));
const repositoryDirectory = resolve(buildDirectory, '..');
const assetsDirectory = resolve(repositoryDirectory, '..', 'grafjs.github.io', 'assets');
const packageEntries = {
  core: 'packages/core/src/index.js',
  text: 'packages/text/src/index.js',
  viewer: 'packages/viewer/src/viewer.js',
  editor: 'packages/editor/src/editor.js',
};

await mkdir(assetsDirectory, { recursive: true });
await build({
  absWorkingDir: repositoryDirectory,
  entryPoints: Object.fromEntries(
    Object.entries(packageEntries).map(([name, path]) => [
      `graf.${name}`,
      path,
    ]),
  ),
  outdir: assetsDirectory,
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2020',
  external: ['@grafjs/*', '@resvg/resvg-js'],
});

await Promise.all([
  copyFile(
    resolve(repositoryDirectory, 'packages/viewer/src/viewer.css'),
    resolve(assetsDirectory, 'graf.viewer.css'),
  ),
  copyFile(
    resolve(repositoryDirectory, 'packages/editor/src/editor.css'),
    resolve(assetsDirectory, 'graf.editor.css'),
  ),
]);