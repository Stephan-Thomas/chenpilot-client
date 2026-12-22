import { describe, expect, it, vi } from 'vitest';
import {
  CHAT_DENSITY_STORAGE_KEY,
  DEFAULT_CHAT_DENSITY,
  getStoredChatDensity,
  setStoredChatDensity,
} from './chatDensity';

describe('chat density preference', () => {
  it('defaults to spacious and persists a compact choice', () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: vi.fn((key: string) => values.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => values.set(key, value)),
    };

    expect(getStoredChatDensity(storage)).toBe(DEFAULT_CHAT_DENSITY);
    setStoredChatDensity('compact', storage);
    expect(storage.setItem).toHaveBeenCalledWith(CHAT_DENSITY_STORAGE_KEY, 'compact');
    expect(getStoredChatDensity(storage)).toBe('compact');
  });

  it('falls back safely for invalid values and unavailable storage', () => {
    const storage = { getItem: () => 'dense', setItem: () => { throw new Error('blocked'); } };
    expect(getStoredChatDensity(storage)).toBe(DEFAULT_CHAT_DENSITY);
    expect(() => setStoredChatDensity('compact', storage)).not.toThrow();
    expect(getStoredChatDensity(null)).toBe(DEFAULT_CHAT_DENSITY);
  });
});