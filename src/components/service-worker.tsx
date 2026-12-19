"use client";

import { useEffect } from "react";

/** Lets phones install the app. Browsers allow this only over HTTPS or on localhost. */
export function ServiceWorker() {
  useEffect(() => {
    // A failure only means the app cannot be installed; every screen still works.
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
