import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const requireVue = createRequire(new URL('../mail-vue/package.json', import.meta.url));
const { createServer } = await import(requireVue.resolve('vite'));
let server, useAttachmentUrls, materializeQuotedImages, fixture, vue;
before(async () => {
  server = await createServer({
    configFile: false, root: fileURLToPath(new URL('../mail-vue', import.meta.url)),
    server: { middlewareMode: true, hmr: false }, appType: 'custom',
    optimizeDeps: { noDiscovery: true, include: [] },
    plugins: [{ name: 'isolated-attachment-api',
      resolveId(id) {
        if (id === '@/request/object.js' || id === '@/store/setting.js') return '\0' + id;
        if (id.startsWith('@/')) return fileURLToPath(new URL('../mail-vue/src/' + id.slice(2), import.meta.url));
      },
      load(id) {
        if (id === '\0@/store/setting.js') return 'export const useSettingStore = () => ({settings:{r2Domain:"https://public.example.test"}});';
        if (id === '\0@/request/object.js') return `
          export const calls = [];
          export let reject = false;
          export const setReject = value => { reject = value; };
          export let beforeSign = null;
          export const intercept = fn => { beforeSign = fn; };
          export async function signObjectUrls(keys) {
            calls.push([...keys]);
            if (beforeSign) await beforeSign(keys);
            if (reject) throw new Error('Signing unavailable');
            return {urls: Object.fromEntries(keys.filter(key => !key.includes('foreign')).map(key => [key, '/oss/' + key + '?v=3&uid=7&exp=' + (Math.floor(Date.now()/1000) + 3600) + '&sig=test']))};
          }
        `;
      }
    }]
  });
  ({ useAttachmentUrls } = await server.ssrLoadModule('/src/utils/attachment-urls.js'));
  ({ materializeQuotedImages } = await server.ssrLoadModule('/src/utils/quote-images.js'));
  fixture = await server.ssrLoadModule('@/request/object.js');
  vue = requireVue('vue');
});
after(async () => { await server?.close(); });
const flush = async () => { await new Promise(resolve => setImmediate(resolve)); };

for (const failure of [false, true]) {
  test(`private attachment rendering with a public domain and signing ${failure ? 'failure' : 'success'}`, async () => {
    fixture.calls.length = 0;
    fixture.setReject(failure);
    const scope = vue.effectScope();
    const html = '<img src="{{domain}}attachments/owned.png"><img src="/attachments/foreign.png">';
    try {
      const urls = scope.run(() => useAttachmentUrls(() => [{ content: html, attList: [{ key: 'attachments/file.txt' }] }], () => 'user/1'));
      assert.equal(urls.attachmentUrl('attachments/file.txt'), '');
      assert.doesNotMatch(urls.formatImage(html), /public\.example|src="\/?attachments\//);
      await flush();
      assert.deepEqual(fixture.calls, [['attachments/file.txt', 'attachments/foreign.png', 'attachments/owned.png']]);
      assert.equal(urls.attachmentUrl('attachments/foreign.png'), '');
      assert.doesNotMatch(urls.formatImage(html), /public\.example|src="\/?attachments\//);
      if (failure) {
        assert.equal(urls.attachmentUrl('attachments/file.txt'), '');
        assert.deepEqual(urls.trustedImageUrls.value, []);
      } else {
        assert.match(urls.attachmentUrl('attachments/file.txt'), /^\/oss\/attachments\/file.txt\?.*sig=/);
        assert.match(urls.formatImage(html), /src="\/oss\/attachments\/owned.png\?.*sig=/);
        assert.equal(urls.trustedImageUrls.value.length, 2);
        assert.ok(urls.trustedImageUrls.value.every(url => url.includes('sig=') && !url.includes('foreign')));
      }
    } finally { scope.stop(); fixture.setReject(false); }
  });
}

function mailbox(count) {
  const scope = vue.effectScope();
  const identity = vue.ref('user1/alias1');
  const keys = Array.from({length: count}, (_, i) => 'attachments/file-' + String(i).padStart(4, '0'));
  const messages = vue.ref([{attList: [...keys, ...keys].map(key => ({key}))}]);
  const urls = scope.run(() => useAttachmentUrls(() => messages.value, () => identity.value));
  return {scope, identity, keys, messages, urls};
}

for (const count of [0, 1, 199, 200, 201, 401]) {
  test('signs every unique item with bounded concurrency: ' + count, async () => {
    fixture.calls.length = 0;
    let concurrent = 0, peak = 0;
    fixture.intercept(async () => { peak = Math.max(peak, ++concurrent); await flush(); concurrent--; });
    const {scope, keys, urls} = mailbox(count);
    try {
      for (let i = 0; i < 6; i++) await flush();
      assert.deepEqual(fixture.calls.flat(), keys);
      assert.ok(peak <= 2);
      assert.ok(fixture.calls.every(batch => batch.length <= 200));
      assert.equal(urls.trustedImageUrls.value.length, count);
    } finally { scope.stop(); fixture.intercept(null); }
  });
}

test('one failed batch leaves successful batches usable and can be retried', async () => {
  fixture.intercept(async keys => { if (keys.includes('attachments/file-0200')) throw Error(); });
  const {scope, keys, urls} = mailbox(401);
  try {
    await flush();
    assert.equal(urls.trustedImageUrls.value.length, 201);
    assert.equal(urls.attachmentState(keys[250]), 'failed');
    fixture.intercept(null);
    await urls.retryAttachment(keys[250]);
    assert.equal(urls.attachmentState(keys[250]), 'ready');
  } finally { scope.stop(); fixture.intercept(null); }
});

test('expiry, same keys, preview and download reads, and bounded unavailable recovery', async t => {
  const now = Date.now();
  let clock = now;
  t.mock.method(Date, 'now', () => clock);
  fixture.calls.length = 0;
  const {scope, keys: [key], urls, messages} = mailbox(1);
  try {
    await flush();
    const initial = urls.attachmentUrl(key);
    clock += 3601000;
    messages.value = [...messages.value];
    await flush();
    assert.notEqual(urls.attachmentUrl(key), initial);
    assert.equal(fixture.calls.length, 2);
    let statuses = [404,200];
    t.mock.method(globalThis, 'fetch', async url => {
      assert.ok(Number(new URL(url, 'https://example.test').searchParams.get('exp')) > clock / 1000);
      return new Response('file contents', {status: statuses.shift()});
    });
    clock += 3601000;
    let opened;
    await urls.readAttachment(key, blob => { opened = blob; });
    assert.equal(await opened.text(), 'file contents');
    assert.equal(fixture.calls.length, 4);
    clock += 3601000;
    statuses = [200];
    let downloaded;
    t.mock.method(URL,'createObjectURL', blob => { downloaded = blob; return 'blob:test'; });
    t.mock.method(globalThis,'setTimeout', () => 0);

    await urls.downloadAttachment({key,filename:'fixture.txt'});
    assert.equal(urls.preparedDownloads.get(key).url, 'blob:test');
    urls.followPreparedDownload({preventDefault: () => assert.fail('fresh checked bytes')}, {key});
    assert.equal(urls.preparedDownloads.has(key), false);
    assert.equal(await downloaded.text(),'file contents');
    statuses = [403,404];
    let retried = null;
    await urls.readAttachment(key, blob => { retried = blob; });
    assert.equal(retried, null);
    assert.equal(urls.attachmentState(key), 'failed');
    statuses = [200];
    await urls.retryAttachment(key);
    assert.equal(await retried.text(), 'file contents');
    urls.recoverImage(urls.attachmentUrl(key)); await flush();
    urls.recoverImage(urls.attachmentUrl(key));
    assert.equal(urls.attachmentState(key), 'failed');
  } finally { scope.stop(); }
});

test('old signing and object reads cannot publish after alias change, logout or disposal', async t => {
  let release;
  fixture.intercept(() => new Promise(resolve => { release = resolve; }));
  const {scope, identity, keys:[key], urls} = mailbox(1);
  try {
    await flush();
    const old = release;
    identity.value = 'other/alias2';
    await flush();
    old(); await flush();
    assert.equal(urls.attachmentUrl(key), '');
    release(); await flush();
    t.mock.method(globalThis, 'fetch', () => new Promise(resolve => { release = () => resolve(new Response('old')); }));
    const read = urls.readAttachment(key, () => assert.fail('cross-session read'));
    await flush();
    identity.value = null;
    release(); await read;
    identity.value = 'new/alias3'; await flush();
    scope.stop();
    release(); await flush();
    assert.equal(urls.trustedImageUrls.value.length, 0);
  } finally { scope.stop(); fixture.intercept(null); }
});

test('second tap after expiry renews and a mailbox switch revokes prepared bytes', async t => {
  let clock = Date.now();
  t.mock.method(Date, 'now', () => clock);
  t.mock.method(globalThis, 'fetch', async () => new Response('private file'));
  const revoked = [];
  let created = 0;
  t.mock.method(URL, 'createObjectURL', () => 'blob:checked-' + ++created);
  t.mock.method(URL, 'revokeObjectURL', url => revoked.push(url));
  const {scope, identity, urls, keys: [key]} = mailbox(1);
  const item = {key, filename: 'file.txt'};
  try {
    await urls.downloadAttachment(item);
    const first = urls.preparedDownloads.get(key).url;
    let prevented = false;
    clock += 3601000;
    await urls.followPreparedDownload({preventDefault() { prevented = true; }}, item);
    assert.equal(prevented, true);
    const second = urls.preparedDownloads.get(key).url;
    assert.notEqual(first, second);
    assert.deepEqual(revoked, [first]);
    identity.value = 'user2/alias1';
    assert.equal(urls.preparedDownloads.has(key), false);
    assert.deepEqual(revoked, [first, second]);
  } finally { scope.stop(); }
});

test('renews expired inline images without replacing messages array or mutating render state', async t => {
  let clock = Date.now();
  t.mock.method(Date, 'now', () => clock);
  let scheduledCallback = null;
  let scheduledDelay = null;
  t.mock.method(globalThis, 'setTimeout', (fn, delay) => {
    scheduledCallback = fn;
    scheduledDelay = delay;
    return { unref() {} };
  });
  t.mock.method(globalThis, 'clearTimeout', () => {});

  fixture.calls.length = 0;
  fixture.setReject(false);
  const olderHtml = '<img src="{{domain}}attachments/older.png">';
  const latestHtml = '<img src="{{domain}}attachments/latest.png">';
  const sameMessages = [
    { emailId: 1, content: olderHtml },
    { emailId: 2, content: latestHtml }
  ];
  const scope = vue.effectScope();
  try {
    const urls = scope.run(() => useAttachmentUrls(() => sameMessages, () => 'user1/alias1'));
    await flush();
    assert.equal(fixture.calls.length, 1);
    const firstOlderUrl = urls.attachmentUrl('attachments/older.png');
    assert.match(firstOlderUrl, /^\/oss\/attachments\/older\.png\?.*sig=/);
    assert.ok(scheduledDelay >= 3_569_000 && scheduledDelay <= 3_571_000);

    // Advance past signing TTL without replacing sameMessages.
    clock += 3_601_000;
    const callsBeforeRender = fixture.calls.length;
    const expiredRendered = urls.formatImage(olderHtml);
    assert.equal(fixture.calls.length, callsBeforeRender, 'formatImage must not mutate state during render');
    assert.match(expiredRendered, /data:image\/gif;base64,/);
    assert.equal(urls.attachmentState('attachments/older.png'), 'loading');

    // Expanding an older collapsed message triggers refreshAttachments() and re-signs in place.
    urls.refreshAttachments();
    await flush();
    assert.equal(fixture.calls.length, 2);
    const renewedOlderUrl = urls.attachmentUrl('attachments/older.png');
    assert.notEqual(renewedOlderUrl, firstOlderUrl);
    assert.match(urls.formatImage(olderHtml), /src="\/oss\/attachments\/older\.png\?.*sig=/);
    assert.equal(urls.attachmentState('attachments/older.png'), 'ready');

    // Scheduled lifecycle renewal timer also renews open messages and surfaces Retry on failure.
    clock += 3_601_000;
    fixture.setReject(true);
    assert.equal(typeof scheduledCallback, 'function');
    scheduledCallback();
    await flush();
    assert.deepEqual(urls.failedImages(olderHtml), ['attachments/older.png']);
    fixture.setReject(false);
    await urls.retryAttachment('attachments/older.png');
    await flush();
    assert.deepEqual(urls.failedImages(olderHtml), []);
    assert.match(urls.formatImage(olderHtml), /src="\/oss\/attachments\/older\.png\?.*sig=/);
  } finally {
    scope.stop();
    fixture.setReject(false);
  }
});

test('materializeQuotedImages preserves inline image/bmp while rejecting non-raster MIME types', async t => {
  const bmpBytes = Uint8Array.from(Buffer.from(
    '424d3a000000000000003600000028000000010000000100000001001800000000000400000000000000000000000000000000000000ff000000',
    'hex'
  ));
  t.mock.method(globalThis, 'fetch', async url => {
    if (String(url).includes('shot.bmp')) {
      return new Response(bmpBytes, { status: 200, headers: { 'Content-Type': 'image/bmp' } });
    }
    return new Response('<svg></svg>', { status: 200, headers: { 'Content-Type': 'image/svg+xml' } });
  });
  const html = '<p><img src="{{domain}}attachments/shot.bmp"><img src="{{domain}}attachments/vector.svg"></p>';
  const scope = vue.effectScope();
  try {
    const urls = scope.run(() => useAttachmentUrls(() => [{ content: html }], () => 'user1/alias1'));
    const rewritten = await materializeQuotedImages(html, {
      quoteCurrent: () => true,
      readAttachment: urls.readAttachment,
      toDataUrl: async blob => `data:${blob.type};base64,${Buffer.from(await blob.arrayBuffer()).toString('base64')}`
    });
    assert.match(rewritten, /src="data:image\/bmp;base64,Qk06/);
    assert.match(rewritten, /<img src="">/);
  } finally {
    scope.stop();
  }
});
