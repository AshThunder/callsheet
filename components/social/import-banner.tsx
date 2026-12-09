"use client";

import { useState } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Call } from "@/lib/calls";

/** Shown to signed-in users who still have calls from local mode in this browser. */
export function ImportBanner({ local, onImport }: { local: Call[]; onImport: (calls: Call[]) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  if (!local.length || done) return null;
  return (
    <div role="status" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/40 bg-primary/10 p-3 text-sm">
      <span>You have <b>{local.length}</b> call{local.length === 1 ? "" : "s"} from local mode in this browser.</span>
      <Button className="h-11" disabled={busy} onClick={async () => { setBusy(true); try { await onImport(local); setDone(true); } finally { setBusy(false); } }}>
        <Upload aria-hidden />Import to my account
      </Button>
    </div>
  );
}
