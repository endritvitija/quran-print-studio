import { useState, useEffect } from 'react';

export default function usePreference<T>(name: string, initial: T) {
  const key = `studio-ui-${name}`;
  const [value, set] = useState<T>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) || 'null') ?? initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* Ephemeral UI when storage is unavailable. */
    }
  }, [value, key]);
  return [value, set] as const;
}
