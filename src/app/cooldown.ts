/** Seconds left of a cooldown that began at `last`; never longer than the cooldown itself, even if the clock moved back. */
export function secondsLeft(last: number, cooldown: number, now = Date.now()): number {
  const left = Math.min(cooldown, last + cooldown - now);
  return left > 0 ? Math.ceil(left / 1000) : 0;
}
