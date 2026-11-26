import { describe, it, expect } from 'vitest';
import { CORE_VERSION } from 'drawtogether-core';

describe('client smoke test', () => {
  it('imports the core package', () => {
    expect(CORE_VERSION).toBeTruthy();
  });
});
