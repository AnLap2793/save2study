import { describe, expect, it } from 'vitest';
import { toHostPermissionPattern } from './host-permission-pattern';

describe('toHostPermissionPattern', () => {
  it('drops path and port so the pattern matches the whole host', () => {
    expect(toHostPermissionPattern('https://openrouter.ai/api/v1')).toBe('https://openrouter.ai/*');
    expect(toHostPermissionPattern(' http://localhost:11434/v1 ')).toBe('http://localhost/*');
  });

  it('rejects invalid or non-http URLs', () => {
    expect(toHostPermissionPattern('not a url')).toBeNull();
    expect(toHostPermissionPattern('ftp://x.com')).toBeNull();
    expect(toHostPermissionPattern('javascript:alert(1)')).toBeNull();
  });
});
