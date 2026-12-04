/** Schlanker, typisierter Event-Bus – entkoppelt Szenen, UI und Systeme. */
export type EventHandler<T = void> = (payload: T) => void;

export class EventBus<M extends Record<string, unknown>> {
  private handlers = new Map<keyof M, Set<EventHandler<never>>>();

  on<K extends keyof M>(event: K, handler: EventHandler<M[K]>): () => void {
    let set = this.handlers.get(event);
    if (!set) {
      set = new Set();
      this.handlers.set(event, set);
    }
    set.add(handler as EventHandler<never>);
    return () => this.off(event, handler);
  }

  off<K extends keyof M>(event: K, handler: EventHandler<M[K]>): void {
    this.handlers.get(event)?.delete(handler as EventHandler<never>);
  }

  emit<K extends keyof M>(event: K, payload?: M[K]): void {
    const set = this.handlers.get(event);
    if (!set) return;
    for (const h of set) (h as EventHandler<M[K]>)(payload as M[K]);
  }

  clear(): void {
    this.handlers.clear();
  }
}
