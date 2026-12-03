import { it, expect } from 'vitest';
import { isVerifiedFreeTextModel } from '../src/ai/openRouter.js';

it('rechaza modelos sin precios verificables', () => {
  expect(isVerifiedFreeTextModel({}, 'test/model:free')).toBe(false);
});
