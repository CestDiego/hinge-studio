import { lstatSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const templates = new Set(['guilin', 'cusco', 'tokyo', 'tide', 'flare', 'echo', 'matcha', 'oolong', 'hibiscus']);
const maxBytes = 2 * 1024 * 1024;

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function readFile(path, limit) {
  const stat = lstatSync(path);
  check(stat.isFile() && stat.nlink === 1, 'Expected a regular file without links');
  check(stat.size > 0 && stat.size <= limit, `Expected 1–${limit} bytes in ${path}`);
  return readFileSync(path);
}

function label(value, key, max) {
  check(typeof value === 'string', `${key} must be text`);
  const text = value.trim().normalize('NFC');
  check(text.length && [...text].length <= max && !/[<>\p{Cc}\p{Cs}\p{Bidi_Control}\p{Zl}\p{Zp}]/u.test(text),
    `${key} must be a single line of plain text with 1–${max} characters`);
  return text;
}

function metadata(raw) {
  const post = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw));
  check(post && Object.keys(post).sort().join('|') === 'author|template|title',
    'post.json needs exactly title, author and template');
  check(templates.has(post.template), 'Unknown template');
  return {
    title: label(post.title, 'title', 60),
    author: label(post.author, 'author', 40),
    template: post.template
  };
}

// Check JPEG framing and dimensions without decoding pixels. The reviewer
// still previews the image. Discard APP segments (EXIF, XMP, etc.) and comments.
function cleanJPEG(bytes) {
  const invalid = 'Expected a complete baseline or progressive JPEG';
  check(bytes.length > 4 && bytes.readUInt16BE() === 0xffd8, invalid);
  const chunks = [bytes.subarray(0, 2)];
  let pos = 2, components = 0, scans = 0, quantized = false, huffman = false;
  while (pos < bytes.length) {
    check(bytes[pos++] === 0xff, invalid);
    while (bytes[pos] === 0xff) pos++;
    const start = pos - 1;
    const marker = bytes[pos++];
    if (marker === 0xd9) {
      check(scans && pos === bytes.length, invalid);
      chunks.push(bytes.subarray(start));
      return Buffer.concat(chunks);
    }
    check(pos + 2 <= bytes.length, invalid);
    const size = bytes.readUInt16BE(pos);
    const end = pos + size;
    check(size >= 2 && end <= bytes.length, invalid);
    const data = bytes.subarray(pos + 2, end);
    pos = end;
    if ((marker >= 0xe0 && marker <= 0xef) || marker === 0xfe) continue;
    if (marker === 0xc0 || marker === 0xc2) {
      check(!components && data[0] === 8 && [1, 3].includes(data[5]), invalid);
      components = data[5];
      check(data.length === 6 + 3 * components, invalid);
      const height = data.readUInt16BE(1), width = data.readUInt16BE(3);
      check(width && height && width <= 2048 && height <= 2048, 'Maximum size is 2048 × 2048 pixels');
    } else if (marker === 0xdb) {
      check(data.length >= 65, invalid);
      quantized = true;
    } else if (marker === 0xc4) {
      check(data.length >= 18, invalid);
      huffman = true;
    } else if (marker === 0xdd) {
      check(data.length === 2, invalid);
    } else if (marker === 0xda) {
      const count = data[0];
      check(quantized && huffman && count && count <= components && data.length === 4 + 2 * count, invalid);
      check(++scans <= 64, invalid);
      // Within entropy-coded data only escaped FF and restart markers can
      // precede more image bytes. A progressive scan may end in another table.
      while (pos < bytes.length) {
        if (bytes[pos] !== 0xff) { pos++; continue; }
        const next = bytes[pos + 1];
        if (next !== 0 && !(next >= 0xd0 && next <= 0xd7)) break;
        pos += 2;
      }
      check(pos > end && pos < bytes.length, invalid);
    } else {
      throw new Error(invalid);
    }
    chunks.push(bytes.subarray(start, pos));
  }
  throw new Error(invalid);
}

function readPost(parent, slug) {
  check(slug.length <= 48 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug), 'Use a short lower-case slug like blue-moon');
  const dir = join(parent, slug);
  check(lstatSync(dir).isDirectory(), 'Expected a post directory without links');
  const files = readdirSync(dir).sort();
  check(files.length === 2 && files[0] === 'artwork.jpg' && files[1] === 'post.json',
    'Each post must contain only artwork.jpg and post.json');
  const post = metadata(readFile(join(dir, 'post.json'), 4096));
  const image = cleanJPEG(readFile(join(dir, 'artwork.jpg'), maxBytes));
  return { slug, image, entry: { id: 'post-' + slug, ...post, art: './posts/' + slug + '/artwork.jpg' } };
}

export function buildGallery(root = process.cwd()) {
  const source = join(root, 'posts');
  check(lstatSync(source).isDirectory(), 'Expected a posts directory without links');
  const slugs = readdirSync(source).sort().filter(name => name !== 'README.md');
  const posts = slugs.map(slug => {
    try { return readPost(source, slug); }
    catch (error) { throw new Error(`posts/${slug}: ${error.message}`, { cause: error }); }
  });

  // Only generated files can reach dist. Replace the previous gallery on rerun.
  const dist = join(root, 'dist');
  mkdirSync(dist, { recursive: true });
  check(lstatSync(dist).isDirectory(), 'Expected a dist directory without links');
  const out = join(dist, 'posts');
  rmSync(out, { recursive: true, force: true });
  for (const { slug, image } of posts) {
    mkdirSync(join(out, slug), { recursive: true });
    writeFileSync(join(out, slug, 'artwork.jpg'), image, { flag: 'wx' });
  }
  const manifest = join(dist, 'gallery.json');
  rmSync(manifest, { force: true });
  const entries = posts.map(p => p.entry);
  writeFileSync(manifest, JSON.stringify(entries, null, 2) + '\n', { flag: 'wx' });
  return entries;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(`Built ${buildGallery().length} community posts.`);
}
