export type ChatDensity = 'spacious' | 'compact';

export const CHAT_DENSITY_STORAGE_KEY = 'chenpilot.chatDensity';
export const DEFAULT_CHAT_DENSITY: ChatDensity = 'spacious';

type ChatDensityStorage = Pick<Storage, 'getItem' | 'setItem'>;

function getDefaultStorage(): ChatDensityStorage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function getStoredChatDensity(
  storage: ChatDensityStorage | null = getDefaultStorage(),
): ChatDensity {
  if (!storage) return DEFAULT_CHAT_DENSITY;
  try {
    const value = storage.getItem(CHAT_DENSITY_STORAGE_KEY);
    return value === 'compact' || value === 'spacious' ? value : DEFAULT_CHAT_DENSITY;
  } catch {
    return DEFAULT_CHAT_DENSITY;
  }
}

export function setStoredChatDensity(
  density: ChatDensity,
  storage: ChatDensityStorage | null = getDefaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(CHAT_DENSITY_STORAGE_KEY, density);
  } catch {
    // Storage can be unavailable in restricted contexts.
  }
}