const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { gunzipSync } = require('node:zlib');
const root = resolve(__dirname, '..');
const read = file => readFileSync(resolve(root, file), 'utf8');
const source = read('src/index.template.html');
const readable = read('dist/index.html');
const tracked = read('orc-viewer.html');
const wrapper = read('dist/index.self-extract.html');
const payload = wrapper.match(/<script id="self-extract-payload"[^>]*>([\s\S]*?)<\/script>/);
assert.ok(payload, 'gzip payload exists');
assert.equal(gunzipSync(Buffer.from(payload[1].trim(), 'base64')).toString('utf8'), readable, 'self-extract restores exact readable HTML');
function normalizeAboutBuild(value) {
  return value.replace(/ data-built="\d{4}-\d\d-\d\d \d\d:\d\d UTC" data-revision="(?:[a-f0-9]{40})?"/g, ' data-built="BUILD_TIME" data-revision=""')
    .replace(/(https:\/\/github\.com\/ttomohisa\/htmlapps-orc-viewer)\/tree\/[0-9a-f]{40}(?=["<])/g, '$1')
    .replace(/(<span data-bk-en>Built<\/span><\/dt><dd(?: id="builtAt")?>)\d{4}-\d\d-\d\d \d\d:\d\d UTC<\/dd>/g, '$1BUILD_TIME</dd>');
}

const normalizeTimestamp = text => normalizeAboutBuild(text).replace(/"generatedAtUtc":"[^"]+"/, '"generatedAtUtc":"BUILD_TIME"');
assert.equal(normalizeTimestamp(tracked), normalizeTimestamp(readable), 'tracked root HTML matches generated HTML apart from build time; regenerate then copy dist/index.html to orc-viewer.html');
const app = html => {
  const start = html.indexOf('      const storageKey=');
  assert.ok(start > 0, 'application boundary exists');
  return html.slice(start);
};
assert.equal(app(source), app(readable), 'generated app runtime matches source exactly');
console.log('[OK] Source runtime, tracked root, readable HTML, and self-extract payload agree.');
