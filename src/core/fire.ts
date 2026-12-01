/**
 * A tag on damage that burns: fireballs, drake breath. Whatever takes a blow while `burning` runs knows it
 * was fire (the Great Tusker panics; Old Rowan, when he walks, will burn double). Shared: any people's rule
 * may read it, and any fire may set it. The sim is single-threaded, so a counter is enough.
 */
let depth = 0;

/** Run damage that burns. */
export function burning(fn: () => void) {
  depth++;
  try {
    fn();
  } finally {
    depth--;
  }
}

/** Is the blow being dealt right now fire? */
export const isFire = () => depth > 0;
