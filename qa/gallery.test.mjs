import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildGallery } from '../scripts/gallery.mjs';

const example = { title: 'Moonrise', author: 'Zoë', template: 'echo' };
const jpeg = readFileSync(new URL('../public/thumbs/echo.jpg', import.meta.url));

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'gallery-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const source = join(root, 'posts'), dist = join(root, 'dist');
  mkdirSync(source);
  writeFileSync(join(source, 'README.md'), 'Post guidelines');
  function add(slug, post = example, image = jpeg) {
    const dir = join(source, slug);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'post.json'), JSON.stringify(post));
    writeFileSync(join(dir, 'artwork.jpg'), image);
    return dir;
  }
  return { root, source, dist, add, build: () => buildGallery(root) };
}

test('generates sorted stable URLs, drops metadata and removes stale posts', t => {
  const { source, dist, add, build } = fixture(t);
  assert.deepEqual(build(), []);
  add('zen');
  const comment = Buffer.from('fffe000656494557', 'hex');
  const extra = Buffer.from('ffe10008457869660000', 'hex');
  add('blue-moon', example, Buffer.concat([jpeg.subarray(0, 2), extra, comment, jpeg.subarray(2)]));
  const entries = build();
  assert.deepEqual(entries.map(e => e.id), ['post-blue-moon', 'post-zen']);
  assert.deepEqual(entries[0], {
    id: 'post-blue-moon', ...example, art: './posts/blue-moon/artwork.jpg'
  });
  assert.deepEqual(entries, JSON.parse(readFileSync(join(dist, 'gallery.json'))));
  assert.deepEqual(readdirSync(join(dist, 'posts', 'blue-moon')), ['artwork.jpg']);
  const clean = readFileSync(join(dist, entries[0].art));
  assert.equal(clean.includes('Exif'), false);
  assert.equal(clean.includes(comment), false);
  assert.deepEqual(clean, readFileSync(join(dist, entries[1].art)));
  rmSync(join(source, 'zen'), { recursive: true });
  assert.equal(build().length, 1);
  assert.deepEqual(readdirSync(join(dist, 'posts')), ['blue-moon']);
});

test('rejects bad metadata, unknown templates and mixed-in resources', t => {
  const { add, build } = fixture(t);
  for (const patch of [
    { title: '' }, { title: 'x'.repeat(61) }, { title: '<img src=x>' },
    { author: 'a\nname' }, { author: 42 }, { author: '\u202Ename' },
    { template: 'unknown' }, { template: ['echo'] }, { art: 'https://example.org' }
  ]) {
    add('one', { ...example, ...patch });
    assert.throws(build, /posts\/one/);
  }
  const dir = add('one');
  writeFileSync(join(dir, 'index.html'), 'extra');
  assert.throws(build, /only artwork.jpg and post.json/);
});

test('rejects disguised, oversized, truncated and appended image data', t => {
  const { add, build } = fixture(t);
  const large = Buffer.from(jpeg);
  const frame = large.indexOf(Buffer.from([0xff, 0xc0]));
  assert.ok(frame > 0);
  large.writeUInt16BE(2049, frame + 5);
  for (const invalid of [
    Buffer.from('<svg/>'), Buffer.alloc(2097153), jpeg.subarray(0, -2), large,
    Buffer.concat([jpeg, Buffer.from('trailer')]), Buffer.from('ffd8ffdafaffffd9', 'hex')
  ]) {
    add('one', example, invalid);
    assert.throws(build, /posts\/one/);
  }
});

test('rejects invalid paths and symbolic links in source and output roots', t => {
  const { source, dist, add, build } = fixture(t);
  const invalid = add('Bad Slug');
  assert.throws(build, /slug/);
  rmSync(invalid, { recursive: true });
  const one = add('one');
  const two = join(source, 'two');
  symlinkSync(one, two, 'dir');
  assert.throws(build, /without links/);
  rmSync(two);
  add('two');
  const artwork = join(two, 'artwork.jpg');
  rmSync(artwork);
  symlinkSync(join(one, 'artwork.jpg'), artwork);
  assert.throws(build, /without links/);
  rmSync(two, { recursive: true });
  symlinkSync(source, dist, 'dir');
  assert.throws(build, /without links/);
});
