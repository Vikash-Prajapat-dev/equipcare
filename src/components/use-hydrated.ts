"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/**
 * False until the page's scripts have taken over. A form that needs them stays
 * disabled until then: otherwise, on a slow phone, the browser could send the
 * form itself, reload the page and lose what was typed.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(never, () => true, () => false);
}
