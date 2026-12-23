/**
 * Storage-Wrapper mit In-Memory-Fallback (z. B. Private Mode oder deaktivierter
 * LocalStorage). Alle Zugriffe sind gegen Fehler abgesichert.
 */
export type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

const MEMORY_PREFIX = '__moorland_mem_:';

function hasLocalStorage(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    const probe = '__moorland_probe__';
    localStorage.setItem(probe, '1');
    localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

export function createStorage(): StorageLike {
  if (hasLocalStorage()) {
    return {
      getItem: (key) => {
        try {
          return localStorage.getItem(key);
        } catch {
          return null;
        }
      },
      setItem: (key, value) => {
        try {
          localStorage.setItem(key, value);
        } catch {
          /* ignoriert: Speicher voll oder blockiert */
        }
      },
      removeItem: (key) => {
        try {
          localStorage.removeItem(key);
        } catch {
          /* ignoriert */
        }
      },
    };
  }
  return {
    getItem: (key) => {
      try {
        return sessionStorage.getItem(MEMORY_PREFIX + key);
      } catch {
        return null;
      }
    },
    setItem: (key, value) => {
      try {
        sessionStorage.setItem(MEMORY_PREFIX + key, value);
      } catch {
        /* ignoriert */
      }
    },
    removeItem: (key) => {
      try {
        sessionStorage.removeItem(MEMORY_PREFIX + key);
      } catch {
        /* ignoriert */
      }
    },
  };
}
