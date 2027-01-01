// Actual ORC parser/page/presentation regressions in Node.js, without a browser.
// Binary fixtures come from Apache ORC or its Java writer. Collection controls isolate the row adapter.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { createHash } = require('node:crypto');
const { gunzipSync } = require('node:zlib');
const vm = require('node:vm');
const test = require('node:test');
const root = resolve(__dirname, '..');
const fixtures = resolve(__dirname, 'fixtures/orc');
const targets = process.argv.slice(2);
if (!targets.length) targets.push('src/index.template.html', 'dist/index.html', 'dist/index.self-extract.html', 'orc-viewer.html');
function element() {
  return { children: [], dataset: {}, listeners: {}, textContent: '', classList: { add() {}, toggle() {} },
    append(...children) { this.children.push(...children); }, replaceChildren(...children) { this.children = children; },
    querySelector() { return this.children.flatMap(row=>row.children).find(cell=>cell.tabIndex===0); },
    focus() { this.focused=true; },
    setAttribute(name, value) { this[name] = value; }, addEventListener(name, fn) { this.listeners[name] = fn; }, showModal() { this.open = true; } };
}
function harness(source) {
  const elements = new Map();
  const $ = selector => { if (!elements.has(selector)) elements.set(selector, element()); return elements.get(selector); };
  const context = vm.createContext({ textDecoder: new TextDecoder(), TextDecoder, TextEncoder, Uint8Array, DataView, ArrayBuffer, Blob, File, Response, DecompressionStream, Date, Map, Set, setTimeout, clearTimeout,
    APP_CONFIG: { slug: 'orc-viewer' }, state: { language: 'en', files: [], activeId: null }, $, document: { createElement: element }, window: {} });
  const start = source.indexOf('      const I18N='), end = source.indexOf("      $('#chooseButton').addEventListener", start);
  assert.ok(start > 0 && end > start);
  vm.runInContext(source.slice(start, end) + '\nrenderActive=()=>{};renderData=()=>{};renderFileStatus=()=>{};', context);
  async function open(name) {
    const file = new File([readFileSync(resolve(fixtures, name))], name);
    const fs = context.buildFileState(file); context.state.files.push(fs); await context.inspectFile(fs);
    assert.equal(fs.inspection, 'ready', fs.error); assert.equal(fs.dataError, ''); assert.equal(context.isPageReady(fs), true);
    return fs;
  }
  return { c: context, $, open };
}
const manifest = JSON.parse(readFileSync(resolve(fixtures, 'manifest.json'), 'utf8'));
test('ORC fixture bytes match the pinned provenance manifest', () => {
  for (const file of [...manifest.files, ...manifest.generated]) assert.equal(createHash('sha256').update(readFileSync(resolve(fixtures, file.path))).digest('hex'), file.sha256, file.path);
});
for (const target of targets) {
  let source = readFileSync(resolve(root, target), 'utf8');
  if (target.endsWith('self-extract.html')) source = gunzipSync(Buffer.from(source.match(/<script id="self-extract-payload"[^>]*>([\s\S]*?)<\/script>/)[1].trim(), 'base64')).toString('utf8');
  test(`${target}: real primitive-root timestamps reach Table, Record, Inspector and CSV`, async () => {
    const { c, $, open } = harness(source), fs = await open('TestOrcFile.testTimestamp.orc');
    const expected = readFileSync(resolve(fixtures, 'TestOrcFile.testTimestamp.jsn'), 'utf8').trim().split('\n').map(line => JSON.parse(line));
    assert.equal(fs.totalRows, 12); assert.deepEqual(Array.from(fs.fields, f => f.name), ['root']);
    assert.deepEqual(Array.from(fs.rows, row => c.valueForField(row.value, fs.fields[0])), expected);
    c.renderTable(fs);
    const rows = $('#dataTableWrap').children[0].children[1].children;
    assert.deepEqual(rows.map(row => row.children[1].textContent), expected);
    rows[0].children[1].listeners.click();
    assert.equal(rows.filter(row=>row.children[1].tabIndex===0).length,1);
    assert.equal(rows[0].children[1].focused,true);
    rows[1].children[1].listeners.click();
    assert.equal(rows[1].children[1].tabIndex,0);
    assert.equal(rows[0].children[1].tabIndex,-1);
    rows[0].children[1].listeners.click();
    assert.equal($('#cellType').textContent, 'timestamp');
    assert.equal($('#cellField').textContent, 'root'); assert.equal($('#cellValue').textContent, expected[0]);
    c.renderRecords(fs);
    assert.deepEqual(JSON.parse($('#recordList').children[0].children[1].textContent), { root: expected[0] });
    assert.equal(c.buildCurrentCsv(fs), '__record,root\r\n' + expected.map((value, i) => `${i + 1},${value}`).join('\r\n'));
    fs.sort = { field: fs.fields[0], dir: 1 };
    assert.deepEqual(Array.from(c.sortedRows(fs), row => row.value.root), [...expected].sort());
    assert.equal(c.buildCurrentCsv(fs).split('\r\n')[1], `4,${expected[3]}`);
    fs.hiddenFields.add(0); assert.equal(c.buildCurrentCsv(fs).split('\r\n')[0], '__record');
  });
  test(`${target}: legacy statistics use the stripe zone while UTC bounds retain sub-millisecond precision`, async () => {
    const { c, $, open } = harness(source), fs = await open('TestOrcFile.testTimestamp.orc');
    c.renderStatistics(fs);
    const stats = $('#statisticsWrap').children[0].children[0].children[0].children[2].textContent;
    assert.equal(stats, 'values 12 · min 1995-01-01 00:00:00.688 · max 2037-01-01 00:00:00.0');
    // Protobuf fields 3/4 = -1 ms / 0 ms, 5/6 = sub-millisecond nanos plus one.
    const timestamp = c.parseTimestampStats(Uint8Array.of(24, 1, 32, 0, 40, 2, 48, 4));
    const st = { numberOfValues: 2, timestamp: { ...timestamp, minimum: 1234, maximum: 5678 } };
    assert.equal(c.statText(st, {kind: 9}, 'US/Pacific'), 'values 2 · min 1969-12-31 23:59:59.999000001 · max 1970-01-01 00:00:00.000000003');
    assert.equal(c.statText(st, {kind: 18}, 'US/Pacific'), 'values 2 · min 1969-12-31T23:59:59.999000001Z · max 1970-01-01T00:00:00.000000003Z');
  });
  test(`${target}: per-stripe wall times, UTC fallback and instant columns use different clock rules`, async () => {
    const { c, open } = harness(source), fs = await open('TestOrcFile.testTimestamp.orc');
    const stripe = await c.readStripe(fs.file, fs.header, fs.header.stripes[0]);
    const decode = (kind, writerTimezone) => c.decodeColumn(0, 12, { footer: { types: [{kind}] } },
      { sf: { ...stripe.sf, writerTimezone }, streams: stripe.streams });
    // Replay the same encoded seconds/nanos in other zones and as TIMESTAMP_INSTANT.
    for (const zone of [undefined, '', 'Unknown/Place', 'UTC', 'Asia/Tokyo']) {
      assert.equal(decode(9, zone)[9], '1996-08-01 23:00:00.723100809');
    }
    assert.equal(decode(9, 'US/Pacific')[9], '1996-08-02 00:00:00.723100809');
    assert.equal(decode(9, 'Australia/Adelaide')[9], '1996-08-01 22:00:00.723100809');
    const instant = decode(18, 'US/Pacific');
    assert.equal(instant[9], '1996-08-01T23:00:00.723100809Z');
    assert.equal(c.typeOfValue(instant[9], {kind: 18}), 'timestamp_instant');
    const beforeEpoch = -Date.UTC(2015, 0, 1) / 1000 - 1;
    assert.equal(c.timestampFromOrc(beforeEpoch, 123456789n, c.timestampClock('UTC'), true), '1969-12-31T23:59:58.123456789Z');
    const field = {name: 'root', type: {kind: 18}};
    const rows = ['.100000001Z', '.1Z', '.000001Z', '.0Z'].map(f => ({value: {root: '2015-01-01T00:00:00' + f}}));
    assert.deepEqual(Array.from(c.sortedRows({rows, sort: { field, dir: 1 }})), rows.slice().reverse());
  });
  test(`${target}: an out-of-range timestamp leaves the rest of the preview usable`, () => {
    const { c } = harness(source);
    for (const [zone, instant] of [['UTC', true], ['US/Pacific', false]]) {
      const seconds = 9223372036854775807n;
      assert.equal(c.timestampFromOrc(seconds, 123n, c.timestampClock(zone), instant), 'ORC (9223372036854775807 s, 123 ns)');
      assert.equal(c.timestampBound({minimum: seconds}, 'minimum', instant, zone), null);
    }
  });
  test(`${target}: spatial streams preserve nulls, WKB and adjacent timestamps across a DST transition`, async () => {
    const { c, $, open } = harness(source), fs = await open('spatial-time.orc');
    assert.deepEqual(Array.from(c.schemaAsJson(fs.header.schema).fields, f => f.type),
      ['geometry', 'geography', 'timestamp_instant', 'timestamp', 'int']);
    const point = '00 00 00 00 01 3f f0 00 00 00 00 00 00 40 00 00 00 00 00 00 00';
    const [first, second, third] = fs.rows.map(row => row.value);
    assert.equal(c.cellText(first.shape), point);
    assert.equal(c.cellText(first.place), point);
    assert.equal(second.shape, null);
    assert.equal(c.cellText(second.place), '00 00 00 00 01 40 00 00 00 00 00 00 00 40 08 00 00 00 00 00 00');
    assert.equal(third.place, null);
    assert.equal(third.id, 12);
    assert.equal(first.local, '2021-03-14 01:59:59.123456789');
    assert.equal(second.local, '2021-03-14 03:00:00.000000001');
    assert.equal(second.instant, '2021-03-14T10:00:00.000000001Z');
    assert.ok(c.buildCurrentCsv(fs).includes('2021-03-14T10:00:00.100000001Z,2021-03-14 03:00:00.100000001,12'));
    c.renderStatistics(fs);
    const stats = $('#statisticsWrap').children[0].children[0].children.map(tr => tr.children[2].textContent);
    assert.equal(stats[1], 'values 2 · nulls');
    assert.equal(stats[2], 'values 3 · min 2021-03-14T09:59:59.123456789Z · max 2021-03-14T10:00:00.100000001Z');
    assert.equal(stats[3], 'values 3 · min 2021-03-14 01:59:59.123456789 · max 2021-03-14 03:00:00.100000001');
  });
  test(`${target}: non-STRUCT adapter preserves scalar, null, logical, list, map and union values`, async () => {
    const { c } = harness(source);
    // Only stripe IO and column decoding are doubles here; buildSchema, row adapter and lookups are real.
    c.readStripe = async () => ({});
    const values = [null, false, 0, '', 9223372036854775807n, new Uint8Array([0, 1, 255]), '2037-01-01T00:00:00.000Z', '123.45000', ['a', null], { root: 'nested', value: 'preserved' }];
    for (const kind of [0, 4, 7, 8, 9, 10, 11, 13, 14, 15]) {
      const footer = { types: [{ kind, subtypes: kind === 11 ? [1, 2] : [1], fieldNames: [] }, { kind: 7, subtypes: [], fieldNames: [] }, { kind: 7, subtypes: [], fieldNames: [] }] };
      const header = { footer, schema: c.buildSchema(footer) }, field = c.rootFields(header.schema)[0];
      c.decodeColumn = () => values;
      const rows = await c.decodeStripeRows({}, header, { numberOfRows: values.length });
      rows.forEach((row, i) => { assert.deepEqual(Object.keys(row), ['root']); assert.equal(c.valueForField(row, field), values[i]); });
    }
  });
  test(`${target}: genuine STRUCT keeps named fields, nested lists/maps, bytes and exact int64`, async () => {
    const { c, open } = harness(source), fs = await open('TestOrcFile.test1.orc');
    const first = fs.rows[0].value;
    assert.equal(fs.totalRows, 2); assert.equal(fs.fields.length, 12);
    assert.equal(first.string1, 'hi'); assert.equal(first.long1, '9223372036854775807');
    assert.equal(c.valueForField(first, fs.fields.find(f => f.name === 'string1')), 'hi');
    assert.equal(Object.hasOwn(first, 'root'), false); assert.equal(Object.hasOwn(first, 'value'), false);
    assert.equal(Buffer.from(first.bytes1).toString('hex'), '0001020304');
    assert.equal(JSON.stringify(first.list), '[{"int1":3,"string1":"good"},{"int1":4,"string1":"bad"}]');
    assert.equal(JSON.stringify(fs.rows[1].value.map), '{"chani":{"int1":5,"string1":"chani"},"mauddib":{"int1":1,"string1":"mauddib"}}');
    assert.ok(c.buildCurrentCsv(fs).includes('9223372036854775807'));
  });
  test(`${target}: empty BINARY stays distinct in Table, Record, Inspector and CSV`, async () => {
    const { c, $, open } = harness(source), fs = await open('TestOrcFile.test1.orc');
    const empty = fs.rows[1].value.bytes1;
    assert.ok(empty instanceof Uint8Array && !empty.length);
    assert.notEqual(c.cellText(empty), c.cellText(null));
    assert.notEqual(c.cellText(empty), c.cellText(''));
    c.renderTable(fs);
    const cell = $('#dataTableWrap').children[0].children[1].children[1].children[8];
    assert.equal(cell.textContent, 'binary (0 B)');
    cell.listeners.click();
    assert.equal($('#cellType').textContent, 'binary');
    assert.equal($('#cellValue').textContent, 'binary (0 B)');
    c.renderRecords(fs);
    assert.equal(JSON.parse($('#recordList').children[1].children[1].textContent).bytes1, 'binary (0 B)');
    assert.ok(c.buildCurrentCsv(fs).includes(',binary (0 B),bye,'));
  });
  test(`${target}: nested paths use footer type IDs and both kinds of null indicators follow language`, async () => {
    const { c, $, open } = harness(source), fs = await open('TestOrcFile.test1.orc');
    c.renderStatistics(fs);
    const rows = $('#statisticsWrap').children[0].children[0].children;
    assert.equal(rows.length, 23);
    assert.equal($('#statisticsCount').textContent, '23 columns');
    const byPath = name => rows.find(r => r.children[0].textContent === name).children[2].textContent;
    assert.equal(byPath('middle.list.item.int1'), 'values 4 · min 1 · max 2');
    assert.equal(byPath('map.value.int1'), 'values 2 · min 1 · max 5');
    for (const [language, label] of [['en','nulls'], ['ja','nullあり']]) {
      c.state.language = language;
      const st = {numberOfValues: 3, hasNull: true};
      assert.equal(c.statText(st, {kind: 8}), 'values 3 · ' + label);
      assert.equal(c.statText({...st, integer: {minimum: 0}}, {kind: 3}), 'values 3 · ' + label + ' · min 0');
    }
  });
  test(`${target}: the inspected schema remains copyable after a page decode error`, async () => {
    const { c, $, open } = harness(source), fs = await open('TestOrcFile.test1.orc');
    c.state.activeId = fs.id;
    fs.dataError = 'Page decode failed';
    c.renderExportState(fs);
    assert.equal($('#copyCsvButton').disabled, true);
    assert.equal($('#copySchemaButton').disabled, false);
    let copied;
    c.copyText = async text => { copied = JSON.parse(text); return true; };
    c.toast = () => {};
    await c.copySchema();
    assert.equal(copied.fields.length, 12);
    assert.deepEqual(copied.fields[7], {name: 'bytes1', type: 'binary', typeId: 8});
  });
  test(`${target}: genuine empty schema and paged decimal STRUCT remain exportable`, async () => {
    const { c, open } = harness(source), empty = await open('TestOrcFile.emptyFile.orc');
    assert.equal(empty.totalRows, 0); assert.equal(empty.fields.length, 12);
    assert.equal(c.buildCurrentCsv(empty), ['__record', ...empty.fields.map(f => f.name)].join(','));
    const decimal = await open('decimal.orc'); assert.equal(decimal.totalRows, 6000);
    assert.equal(c.valueForField(decimal.rows[0].value, decimal.fields[0]), '-1000.5');
    assert.match(c.buildCurrentCsv(decimal), /^__record,_col0\r\n1,-1000\.5\r\n2,-999\.6/);
    decimal.page = 2; await c.readPage(decimal); assert.equal(decimal.rows[0].recordNumber, 101);
    assert.equal(c.valueForField(decimal.rows[0].value, decimal.fields[0]), '-900.105');
  });
  test(`${target}: genuine DECIMAL page sorts numerically in both directions and exports that order`, async () => {
    const { c, open } = harness(source), fs = await open('decimal.orc');
    // Independent Apache gold values for records 1..100 are strictly increasing.
    fs.sort = { field: fs.fields[0], dir: 1 };
    assert.deepEqual(Array.from(c.sortedRows(fs), row => row.recordNumber), Array.from({ length: 100 }, (_, i) => i + 1));
    const ascending = c.buildCurrentCsv(fs).split('\r\n');
    assert.equal(ascending[1], '1,-1000.5'); assert.equal(ascending[100], '100,-901.104');
    fs.sort.dir = -1;
    assert.deepEqual(Array.from(c.sortedRows(fs), row => row.recordNumber), Array.from({ length: 100 }, (_, i) => 100 - i));
    const descending = c.buildCurrentCsv(fs).split('\r\n');
    assert.equal(descending[1], '100,-901.104'); assert.equal(descending[100], '1,-1000.5');
  });
  test(`${target}: DECIMAL sorting is exact, null-last and source-stable while text sorting is unchanged`, () => {
    const { c } = harness(source);
    const values = ['9007199254740993.01', '9007199254740993.001', '-10', '-2', '0', '-0.000', '+0.0', '1.2', '1.20', '0001.200', '0.0000000000000000000000000002', '0.0000000000000000000000000001', null, null];
    const field = { name: 'amount', index: 0, type: { kind: 14 } };
    const fs = { fields: [field], hiddenFields: new Set(), rows: values.map((amount, i) => ({ recordNumber: i + 1, value: { amount } })), sort: { field, dir: 1 } };
    assert.deepEqual(Array.from(c.sortedRows(fs), row => row.recordNumber), [3, 4, 5, 6, 7, 12, 11, 8, 9, 10, 2, 1, 13, 14]);
    fs.sort.dir = -1;
    assert.deepEqual(Array.from(c.sortedRows(fs), row => row.recordNumber), [1, 2, 8, 9, 10, 11, 12, 5, 6, 7, 4, 3, 13, 14]);
    field.type.kind = 7; fs.sort.dir = 1;
    fs.rows = ['2', '10', '1'].map((amount, i) => ({ recordNumber: i + 1, value: { amount } }));
    assert.deepEqual(Array.from(c.sortedRows(fs), row => row.value.amount), ['1', '10', '2']);
    field.type.kind = 14;
    fs.rows = ['invalid', '12'].map((amount, i) => ({ recordNumber: i + 1, value: { amount } }));
    assert.deepEqual(Array.from(c.sortedRows(fs), row => row.value.amount), ['12', 'invalid']);
  });
  test(`${target}: language target, accessible name, privacy and patch version stay consistent`, () => {
    const nodes = new Map(); const $ = id => { if (!nodes.has(id)) nodes.set(id, element()); return nodes.get(id); };
    const app = JSON.parse(readFileSync(resolve(root, 'app.config.json'), 'utf8'));
    const c = vm.createContext({ state: { language: 'ja' }, APP_CONFIG: app, $, $$: () => [], document: { documentElement: {} }, renderActive() {} });
    const i18nStart = source.indexOf('      const I18N='), i18nEnd = source.indexOf('      function preferredLanguage(');
    const line = name => source.split('\n').find(s => s.trim().startsWith(`function ${name}(`));
    vm.runInContext(source.slice(i18nStart, i18nEnd) + '\n' + line('t') + '\n' + line('applyLanguage'), c);
    for (const [lang, label, accessible, privacy] of [['ja', 'EN', '英語に切り替え', '完全ローカル処理'], ['en', 'JA', 'Switch to Japanese', 'Fully local processing']]) {
      c.state.language = lang; c.applyLanguage();
      assert.equal($('#languageButton').textContent, label); assert.equal($('#languageButton')['aria-label'], accessible); assert.equal($('#languageButton').title, accessible);
      assert.equal(c.t('localBadge'), privacy); assert.ok(c.t('helpRootValues').includes('root'));
    }
 assert.match(app.version, /^\d+\.\d+\.\d+$/);
  {
    const expected = /(?:^|[\\/])src[\\/]/.test(target) ? '<!--BK:VERSION-->' : app.version;
    assert.doesNotMatch(source, /<[^>]*\b(?:class="version(?:-badge)?"|id="versionBadge")/);
    const footer = source.match(/<footer\b[^>]*data-bk-footer[\s\S]*?<\/footer>/)[0];
    const about = source.match(/<details [^>]*data-bk-about[^>]*>[\s\S]*?<dd[^>]*>([^<]*(?:<!--BK:VERSION-->)?[^<]*)<\/dd>/);
    assert.ok(footer.includes('v' + expected));
    assert.equal(about[1].replace(/^v/, ''), expected);
  }
    if (target !== 'src/index.template.html') assert.ok(source.includes('"version":"' + app.version + '"'));
  });
}
