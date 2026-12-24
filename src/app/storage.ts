/** Browser storage throws when cookies are blocked or the quota is full; preferences are never worth a blank page. */
export function read(store: 'localStorage' | 'sessionStorage', key: string): string | null {
  try {
    return window[store].getItem(key);
  } catch {
    return null;
  }
}

export function write(store: 'localStorage' | 'sessionStorage', key: string, value: string): void {
  try {
    window[store].setItem(key, value);
  } catch {
    /* kept in memory only */
  }
}
