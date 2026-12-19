import {createHash} from 'node:crypto';
import {copyFile, cp, lstat, mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {basename} from 'node:path';
import {build} from 'esbuild';

const modelURL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const modelSHA256 = '64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff';
const vision = 'node_modules/@mediapipe/tasks-vision';

async function loadModel() {
  const response = await fetch(modelURL, {redirect: 'error', signal: AbortSignal.timeout(60_000)});
  if (!response.ok) throw new Error('Face Landmarker download failed (HTTP ' + response.status + ')');
  return new Uint8Array(await response.arrayBuffer());
}

// Verify local copies too. Only the built site contains the model and runtime.
const model = process.env.HINGE_FACE_MODEL ? await readFile(process.env.HINGE_FACE_MODEL) : await loadModel();
if (createHash('sha256').update(model).digest('hex') !== modelSHA256) {
  throw new Error('Unexpected Face Landmarker SHA-256. Check the model source before updating the pin.');
}

await rm('dist', {recursive: true, force: true});
await cp('public', 'dist', {
  recursive: true,
  async filter(path) {
    if (basename(path).startsWith('.')) return false;
    if ((await lstat(path)).isSymbolicLink()) throw new Error('No symlinks allowed in public: ' + path);
    return true;
  },
});

await build({
  entryPoints: ['src/main.js'],
  outfile: 'dist/main.js',
  bundle: true,
  format: 'esm',
  target: 'safari17',
  minify: true,
  legalComments: 'eof',
});

await mkdir('dist/tracker', {recursive: true});
await writeFile('dist/tracker/face_landmarker.task', model);
for (const file of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) {
  await copyFile(vision + '/wasm/' + file, 'dist/tracker/' + file);
}
for (const file of ['LICENSE', 'NOTICE']) {
  await copyFile(vision + '/' + file, 'dist/tracker/' + file + '.txt');
}
await copyFile('node_modules/three/LICENSE', 'dist/three-license.txt');
await copyFile('LICENSE', 'dist/LICENSE.txt');
await copyFile('THIRD_PARTY.md', 'dist/THIRD_PARTY.txt');
