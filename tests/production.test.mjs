import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';

test('development notes and source archives stay out of static assets', () => {
  for (const dir of ['public', 'src/assets']) {
    const root = new URL('../' + dir + '/', import.meta.url);
    let files;
    try {
      files = readdirSync(root, { recursive: true });
    } catch (error) {
      if (dir === 'src/assets' && error.code === 'ENOENT') continue;
      throw error;
    }
    assert.deepEqual(files.filter(name => /\.(md|zip)$/i.test(name)), [],
      'Keep development files outside ' + dir);
  }
});
