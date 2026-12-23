import { useLayoutEffect, useRef, useState } from "react";
import type { MutableRefObject } from "react";

/**
 * A callback that never changes identity and never holds a render.
 *
 * React keeps the props a DOM node was mounted with until one of its own
 * attributes or listeners changes, and all closures of one function call share
 * one scope. A handler written inline in `App` and handed to a transcript row
 * therefore keeps that render's whole snapshot alive for as long as the row is
 * on screen, which used to cost one full copy of the conversation per refresh
 * until the window ran out of memory and turned gray. The function returned here
 * is created outside of any component, so it holds nothing but the ref.
 */
export function useStableCallback<Args extends unknown[], Result>(
  handler: (...args: Args) => Result,
): (...args: Args) => Result {
  const latest = useRef(handler);
  useLayoutEffect(() => {
    latest.current = handler;
  });
  const [stable] = useState(() => callLatest(latest));
  return stable;
}

function callLatest<Args extends unknown[], Result>(
  latest: MutableRefObject<(...args: Args) => Result>,
) {
  return (...args: Args): Result => latest.current(...args);
}
