import assert from 'node:assert/strict';
import test from 'node:test';

import { resolveRuntimeConfig } from '../src/data/config';

const key = 'sb_publishable_abcdefghijklmnopqrstuvwxyz';

test('valid Supabase credentials select Supabase and win over the demo flag', () => {
  const config = resolveRuntimeConfig({
    url: 'https://abcdefghij.supabase.co',
    anonKey: key,
    demoFlag: 'true',
  });
  assert.equal(config.mode, 'supabase');
});

test('demo flag selects demo only without valid server credentials', () => {
  assert.equal(resolveRuntimeConfig({ demoFlag: 'true' }).mode, 'demo');
  assert.equal(resolveRuntimeConfig({ url: 'https://example.com', anonKey: key, demoFlag: 'true' }).mode, 'demo');
  assert.equal(resolveRuntimeConfig({ url: 'https://abcdefghij.supabase.co', anonKey: 'short', demoFlag: 'true' }).mode, 'demo');
});

test('no credentials and no demo flag is unconfigured, never demo', () => {
  assert.equal(resolveRuntimeConfig({}).mode, 'unconfigured');
  assert.equal(resolveRuntimeConfig({ demoFlag: 'false' }).mode, 'unconfigured');
  assert.equal(resolveRuntimeConfig({ demoFlag: 'yes' }).mode, 'unconfigured');
});
