import {spawnSync} from 'node:child_process';
import {mkdirSync, readdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const trailer = dirname(fileURLToPath(import.meta.url));
const outputRoot = join(trailer, 'out');
const mode = process.argv[2];

if (!['render', 'preview', 'thumbnail', 'teaser'].includes(mode)) {
  console.error('Usage: node render-version.mjs <render|preview|thumbnail|teaser>');
  process.exit(1);
}

const require = createRequire(import.meta.url);
const cliPackage = require.resolve('@remotion/cli/package.json');
const remotion = join(dirname(cliPackage), require(cliPackage).bin.remotion);

function reserveRevision() {
  mkdirSync(outputRoot, {recursive: true});
  let next = 1n;
  for (const entry of readdirSync(outputRoot)) {
    if (!/^\d+$/.test(entry)) continue;
    const revision = BigInt(entry);
    if (revision >= next) next = revision + 1n;
  }

  for (;; next += 1n) {
    const directory = join(outputRoot, String(next));
    try {
      mkdirSync(directory);
      return directory;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
  }
}

function run(command, args) {
  const result = spawnSync(command, args, {cwd: trailer, stdio: 'inherit'});
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

const revision = reserveRevision();
const composition = 'AltresUllsTrailer';
console.log(`Exporting to ${revision}`);

function renderVideo(compositionId, filename, scale) {
  run(process.execPath, [
    remotion, 'render', 'index.tsx', compositionId, join(revision, filename),
    '--codec=h264', '--audio-codec=aac', `--scale=${scale}`, '--concurrency=2',
    '--x264-preset=fast', '--overwrite=false', '--quiet',
  ]);
}

function renderThumbnail() {
  run(process.execPath, [
    remotion, 'still', 'index.tsx', composition, join(revision, 'thumbnail.png'),
    '--frame=842', '--overwrite=false', '--quiet',
  ]);
}

if (mode === 'teaser') {
  renderVideo('AltresUllsTeaser', 'altres-ulls-ca-teaser.mp4', 1);
} else if (mode === 'thumbnail') {
  renderThumbnail();
} else {
  run('python3', ['prepare-audio.py', '--subtitles-only', '--output-dir', revision]);
  renderVideo(composition, 'altres-ulls-ca-preview.mp4', 0.5);
  if (mode === 'render') {
    renderVideo(composition, 'altres-ulls-ca-4k.mp4', 2);
    renderThumbnail();
  }
}
