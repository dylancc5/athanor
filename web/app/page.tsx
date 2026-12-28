import { Suspense } from "react";
import { AppShell } from "@/components/panels/AppShell";
import { Splash } from "@/components/ui/Splash";

// `useSearchParams` (deep links) must sit inside a Suspense boundary or the
// static build fails on prerender.
export default function Home() {
  return (
    <Suspense fallback={<Splash />}>
      <AppShell />
    </Suspense>
  );
}
