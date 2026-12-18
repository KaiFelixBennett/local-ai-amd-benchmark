/**
 * Minimal typed publish/subscribe bus used for decoupled internal
 * communication (e.g. progression → UI toasts, achievements → audio).
 *
 * Deliberately tiny: no wildcard events, no priority, no once-chaining beyond
 * `once()`. All subscriptions returned as unsubscribe functions so scenes can
 * clean up deterministically.
 */

export type Handler<T> = (payload: T) => void;

export class EventBus<Map extends Record<string, unknown>> {
  private handlers = new Map<keyof Map, Set<Handler<never>>>();

  on<K extends keyof Map>(event: K, handler: Handler<Map[K]>): () => void {
    let set = this.handlers.get(event);
    if (!set) {
      set = new Set();
      this.handlers.set(event, set);
    }
    set.add(handler as Handler<never>);
    return () => this.off(event, handler);
  }

  once<K extends keyof Map>(event: K, handler: Handler<Map[K]>): () => void {
    const wrapped = (payload: Map[K]): void => {
      this.off(event, wrapped);
      handler(payload);
    };
    return this.on(event, wrapped);
  }

  off<K extends keyof Map>(event: K, handler: Handler<Map[K]>): void {
    this.handlers.get(event)?.delete(handler as Handler<never>);
  }

  emit<K extends keyof Map>(event: K, payload: Map[K]): void {
    const set = this.handlers.get(event);
    if (!set) return;
    for (const handler of [...set]) {
      (handler as Handler<Map[K]>)(payload);
    }
  }

  clear(): void {
    this.handlers.clear();
  }
}