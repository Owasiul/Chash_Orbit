"use client";

import * as React from "react";

// Starts Aster's delegated button behavior (the hover fill that grows from the
// pointer) once for the whole document. Only `.as-button` elements are touched,
// so React keeps full control of the DOM.
export function AsterRuntime() {
  React.useEffect(() => {
    let cancelled = false;
    import("aster-ds").then(({ initButton }) => {
      if (!cancelled) initButton(document);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return null;
}
