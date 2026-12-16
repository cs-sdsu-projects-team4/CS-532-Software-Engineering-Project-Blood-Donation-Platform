// In-memory stand-in for expo-secure-store used in unit tests. The real module
// is a native module that cannot load under Node; vitest.config.ts aliases
// 'expo-secure-store' to this file so api.ts can be exercised in isolation.
const store = new Map<string, string>();

export async function getItemAsync(key: string): Promise<string | null> {
  return store.has(key) ? (store.get(key) as string) : null;
}

export async function setItemAsync(key: string, value: string): Promise<void> {
  store.set(key, value);
}

export async function deleteItemAsync(key: string): Promise<void> {
  store.delete(key);
}

// Test-only helpers (not part of the real expo-secure-store surface).
export function __seed(key: string, value: string): void {
  store.set(key, value);
}

export function __reset(): void {
  store.clear();
}
