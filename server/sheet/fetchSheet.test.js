import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv } from './fetchSheet.js';

test('reads CSV with quotes, commas and line breaks inside cells', () => {
  assert.deepEqual(parseCsv('"Name","Kattis ID"\n"Ada, L","a""b"\r\n"two\nlines",""\n'), [
    ['Name', 'Kattis ID'],
    ['Ada, L', 'a"b'],
    ['two\nlines', ''],
  ]);
});
