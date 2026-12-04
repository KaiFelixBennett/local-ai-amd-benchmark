/**
 * Tiny typed event bus. Gameplay logic communicates through this instead of
 * reaching into scenes, which keeps systems testable and avoids global state.
 */

export type Listener<P> = (payload: P) => void;

export interface Subscription {
  off(): void;
}

export class EventBus<M extends Record<string, unknown>> {
  private readonly listeners = new Map<keyof M, Set<Listener<never>>>();

  on<K extends keyof M>(type: K, listener: Listener<M[K]>): Subscription {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(listener as Listener<never>);
    return {
      off: () => this.off(type, listener),
    };
  }

  once<K extends keyof M>(type: K, listener: Listener<M[K]>): Subscription {
    const sub = this.on(type, (payload) => {
      sub.off();
      listener(payload);
    });
    return sub;
  }

  off<K extends keyof M>(type: K, listener: Listener<M[K]>): void {
    const set = this.listeners.get(type);
    if (!set) return;
    set.delete(listener as Listener<never>);
    if (set.size === 0) this.listeners.delete(type);
  }

  emit<K extends keyof M>(type: K, payload: M[K]): void {
    const set = this.listeners.get(type);
    if (!set) return;
    for (const listener of Array.from(set)) {
      (listener as Listener<M[K]>)(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }

  listenerCount(): number {
    let n = 0;
    for (const set of this.listeners.values()) n += set.size;
    return n;
  }
}
