// Bound both the number and lifetime of tenant keys and token sources retained by a worker.
export function credentialCache<T>() {
  const items = new Map<string, { value: T; at: number }>();
  return {
    get(key: string) {
      const item = items.get(key);
      if (!item) return;
      items.delete(key);
      if (Date.now() - item.at >= 5 * 60_000) return;
      items.set(key, item);
      return item.value;
    },
    set(key: string, value: T) {
      items.delete(key);
      items.set(key, { value, at: Date.now() });
      const oldest = items.keys().next().value;
      if (items.size > 256 && oldest !== undefined) items.delete(oldest);
    },
    delete: (key: string) => items.delete(key),
  };
}
