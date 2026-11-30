import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const requireVue = createRequire(new URL('../mail-vue/package.json', import.meta.url));
const { createServer } = await import(requireVue.resolve('vite'));

test('only current send receipts invalidate owned aliases, even when accounts switch in flight', async () => {
  const fixtures = {
    '@/request/email.js': `export let pending = [];
      export const emailSidebarStats = () => new Promise(resolve => pending.push(resolve));`,
    '@/router/index.js': 'export default {}'
  };
  const vite = await createServer({
    configFile: false, appType: 'custom', root: fileURLToPath(new URL('../mail-vue', import.meta.url)),
    server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true, include: [] },
    plugins: [{
      name: 'isolated-inbox-api',
      resolveId(id) {
        if (id in fixtures) return '\0' + id;
        if (id.startsWith('@/')) return fileURLToPath(new URL('../mail-vue/src/' + id.slice(2), import.meta.url));
      },
      load(id) { if (id.startsWith('\0')) return fixtures[id.slice(1)]; }
    }]
  });
  function storage() {
    const values = new Map();
    return { getItem: key => values.get(key) ?? null, setItem: (key, val) => values.set(key, val),
      removeItem: key => values.delete(key) };
  }
  const previous = Object.getOwnPropertyDescriptors(globalThis);
  try {
    for (const key of ['localStorage', 'sessionStorage']) {
      Object.defineProperty(globalThis, key, { value: storage(), configurable: true });
    }
    const { createPinia } = requireVue('pinia');
    const { tabSession } = await vite.ssrLoadModule('/src/utils/tab-session.js');
    const { useEmailStore } = await vite.ssrLoadModule('/src/store/email.js');
    const api = await vite.ssrLoadModule('@/request/email.js');
    const inbox = useEmailStore(createPinia());
    const first = tabSession.signIn({ userId: 1, email: 'first@example.test', token: 'fixture-first' });
    inbox.recordLocalDelivery(first, undefined); // An external ACCEPTED result has no local receipts.
    assert.equal(inbox.inboxRevision, 0);
    inbox.recordLocalDelivery(first, [10, 12]);
    assert.deepEqual(inbox.inboxChanges, {
      [first.sessionId + '/10']: 1, [first.sessionId + '/12']: 1, [first.sessionId + '/*']: 1
    });
    const second = tabSession.signIn({ userId: 2, email: 'second@example.test', token: 'fixture-second' });
    inbox.recordLocalDelivery(first, [11]); // Delayed send/status response from the original session.
    assert.equal(inbox.inboxRevision, 1);
    assert.equal(api.pending.length, 1);
    inbox.recordLocalDelivery(second, [20]);
    api.pending[1]({ inboxUnread: 2 });
    api.pending[0]({ inboxUnread: 99 });
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(inbox.sidebarStats, { inboxUnread: 2 });
    assert.equal(inbox.inboxChanges[second.sessionId + '/10'], undefined);
    assert.equal(inbox.inboxChanges[first.sessionId + '/11'], undefined);
    assert.equal(inbox.inboxChanges[second.sessionId + '/20'], 2);
  } finally {
    for (const key of ['localStorage', 'sessionStorage']) {
      if (previous[key]) Object.defineProperty(globalThis, key, previous[key]);
      else delete globalThis[key];
    }
    await vite.close();
  }
});
