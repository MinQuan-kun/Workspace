// Refresh with: node scripts/build-miku-todo.mjs <TodoApp checkout>
// Checked-in assets let Next build without a second repository or install.
// Last synced from MinQuan-kun/TodoApp 7e8d9c7 (npm ci in that checkout).
import { createRequire } from 'node:module';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

if (!process.argv[2]) throw Error('Pass the path to the TodoApp checkout');
const repo = resolve(process.argv[2]);
const vendor = resolve('public/miku-todo/vendor');
const { build } = createRequire(resolve(repo, 'package.json'))('esbuild');
await mkdir(vendor, { recursive: true });
const result = await build({
  stdin: {
    resolveDir: repo,
    contents: `import 'tailwindcss/preflight.css';
      import './desktop/src/productivity/theme.css';
      import Workspace from './desktop/src/productivity/Workspace';
      import { createElement } from 'react';
      import { createRoot } from 'react-dom/client';
      export function mount(root, props) {
        createRoot(root).render(createElement(Workspace, props));
      }`,
  },
  alias: Object.fromEntries(['react', 'react-dom', 'lucide-react', '@fontsource/be-vietnam-pro']
    .map(name => [name, resolve(repo, 'node_modules', name)])),
  bundle: true, minify: true, jsx: 'automatic', format: 'esm', write: false,
  outfile: resolve(vendor, 'workspace.js'),
  external: ['/img/*'],
  loader: { '.woff2': 'file', '.woff': 'file' },
});
for (const file of result.outputFiles) {
  if (/\.(css|js)$/.test(file.path)) {
    await writeFile(file.path, file.text
      .replaceAll('/img/miku-icon.png', '/images/icons/miku-todo-square.png')
      .replaceAll('/img/', '/miku-todo/vendor/'));
  } else await writeFile(file.path, file.contents);
}
for (const name of ['miku-portrait.webp', 'miku.gif']) {
  await copyFile(resolve(repo, 'public/img', name), resolve(vendor, name));
}
const licenses = await Promise.all(['react', 'react-dom', 'lucide-react', '@fontsource/be-vietnam-pro', 'tailwindcss']
  .map(async name => name + '\n' + await readFile(resolve(repo, 'node_modules', name, 'LICENSE'), 'utf8')));
await writeFile(resolve(vendor, 'licenses.txt'), licenses.join('\n\n'));
