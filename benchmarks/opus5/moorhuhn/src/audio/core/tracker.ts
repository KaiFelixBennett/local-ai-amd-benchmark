/**
 * Node lifetime tracking: every group of nodes created for a sound is released
 * (disconnected) once all of its scheduled sources have ended. The counters make
 * leaks visible in the audio lab.
 */

const stats = { created: 0, released: 0 };

export interface NodeGroupStats {
  readonly live: number;
  readonly created: number;
  readonly released: number;
}

export function nodeGroupStats(): NodeGroupStats {
  return { live: stats.created - stats.released, created: stats.created, released: stats.released };
}

function safeDisconnect(node: AudioNode): void {
  try {
    node.disconnect();
  } catch {
    // already disconnected
  }
}

/**
 * Disconnects `nodes` (and the sources) once every source has fired `onended`.
 * Returns a function that force-releases the group immediately (idempotent).
 */
export function releaseWhenDone(
  sources: readonly AudioScheduledSourceNode[],
  nodes: readonly AudioNode[],
  onDone?: () => void,
): () => void {
  stats.created++;
  let released = false;
  let pending = sources.length;
  const release = (): void => {
    if (released) return;
    released = true;
    stats.released++;
    for (const src of sources) {
      src.onended = null;
      safeDisconnect(src);
    }
    for (const node of nodes) safeDisconnect(node);
    if (onDone) onDone();
  };
  if (pending === 0) {
    release();
    return release;
  }
  for (const src of sources) {
    src.onended = () => {
      pending--;
      if (pending <= 0) release();
    };
  }
  return release;
}

/** Stops a scheduled source without throwing if it was never started or already stopped. */
export function safeStop(src: AudioScheduledSourceNode, when: number): void {
  try {
    src.stop(when);
  } catch {
    // ignore InvalidStateError
  }
}
