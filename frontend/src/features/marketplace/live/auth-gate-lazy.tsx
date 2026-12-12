"use client";

import { lazy, Suspense, type ComponentProps } from "react";

// The dialog brings the sign-in code with it: loaded when a guest asks for it, not with every product card.
const Gate = lazy(() => import("./auth-gate").then((m) => ({ default: m.AuthGate })));

export function LazyAuthGate(props: ComponentProps<typeof Gate>) {
  return (
    <Suspense fallback={null}>
      <Gate {...props} />
    </Suspense>
  );
}
