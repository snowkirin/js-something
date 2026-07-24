import assert from 'node:assert/strict';
import test from 'node:test';

import { greet } from '../src/index.js';

test('전달한 이름으로 인사한다', () => {
  assert.equal(greet('TypeScript'), 'Hello, TypeScript!');
});
