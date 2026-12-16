// A denied getter, a full quota and a denied removal are different failures.
// Keep failed writes (and tombstones) authoritative for this tab.
const temporary = new Map<string, string | null>();

export const storage = {
  getItem(key: string): string | null {
    if (temporary.has(key)) return temporary.get(key) ?? null;
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key: string, value: string): boolean {
    try {
      window.localStorage.setItem(key, value);
      temporary.delete(key);
      return true;
    } catch {
      temporary.set(key, value);
      return false;
    }
  },
  removeItem(key: string) {
    try {
      window.localStorage.removeItem(key);
      temporary.delete(key);
    } catch {
      temporary.set(key, null);
    }
  },
  isTemporary(key: string) {
    return temporary.has(key);
  },
};
