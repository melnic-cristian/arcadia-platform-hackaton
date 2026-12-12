const KEY = 'arcadia.scout.compare';
export const COMPARE_MAX = 4;

/** The artists picked for Compare, kept for the session so "Add to compare" works from any page. */
export const compareStore = {
  get(): string[] {
    try {
      const v = JSON.parse(window.sessionStorage.getItem(KEY) ?? '[]');
      return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, COMPARE_MAX) : [];
    } catch {
      return [];
    }
  },
  set(ids: string[]): void {
    try {
      window.sessionStorage.setItem(KEY, JSON.stringify([...new Set(ids)].slice(0, COMPARE_MAX)));
    } catch {
      // Storage off: Compare still works from the URL.
    }
  },
  add(id: string): string[] {
    const next = [...this.get().filter((x) => x !== id), id].slice(-COMPARE_MAX);
    this.set(next);
    return next;
  },
};
