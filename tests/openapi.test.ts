import { readFileSync } from 'node:fs';
import { it, expect } from 'vitest';

it('documenta los endpoints principales', () => {
  const spec = JSON.parse(readFileSync('docs/openapi.json', 'utf8'));
  expect(spec.paths['/health'].get).toBeDefined();
  expect(spec.paths['/api/v1/ask'].post).toBeDefined();
  expect(spec.paths['/api/v1/extract'].post).toBeDefined();
});
