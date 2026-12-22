import assert from 'node:assert/strict';
import test from 'node:test';

import { dictionaries, translate } from '../src/i18n';
import { LANGUAGES } from '../src/types';

test('all three dictionaries have the exact same keys and no empty strings', () => {
  const ruKeys = Object.keys(dictionaries.ru).sort();
  for (const language of LANGUAGES) {
    const dictionary = dictionaries[language.code];
    assert.deepEqual(Object.keys(dictionary).sort(), ruKeys, `keys differ for ${language.code}`);
    for (const key of ruKeys) {
      assert.ok(dictionary[key as keyof typeof dictionary].trim().length > 0, `empty ${language.code}:${key}`);
    }
  }
});

test('translation interpolates parameters and does not leave placeholders behind', () => {
  const text = translate('ru', 'builder.successText', { number: 'NM-26-0001' });
  assert.ok(text.includes('NM-26-0001'));
  assert.equal(text.includes('{number}'), false);
});

test('Tajik dictionary contains Tajik Cyrillic characters, not Russian-only copy', () => {
  assert.notEqual(dictionaries.tj['tabs.home'], dictionaries.ru['tabs.home']);
  assert.match(dictionaries.tj['tabs.home'], /[ӣҳҷқғӯ]/);
});

test('unknown key falls back safely to the key instead of crashing', () => {
  const result = translate('en', 'missing.key' as never);
  assert.equal(result, 'missing.key');
});
