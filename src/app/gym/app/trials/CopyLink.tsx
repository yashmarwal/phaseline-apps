"use client";
import { useState, useSyncExternalStore } from "react";

/** `url` is the gym's own address (name.phaseline.in) when one is set up; otherwise the same page is reached by `path`. */
export default function CopyLink({ path, url: own }: { path: string; url?: string | null }) {
  const [copied, setCopied] = useState(false);
  const origin = useSyncExternalStore(() => () => {}, () => window.location.origin, () => "");
  const url = own ?? `${origin}${path}`;
  return (
    <div className="card flex flex-wrap items-center gap-3 p-4">
      <div className="min-w-0 flex-1">
        <p className="font-medium">Your free trial page</p>
        <p className="muted truncate">{url}</p>
      </div>
      <button type="button" className="btn btn-sm" onClick={async () => { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>{copied ? "Copied" : "Copy link"}</button>
      <a href={own ?? path} target="_blank" rel="noopener noreferrer" className="btn btn-sm">Open</a>
    </div>
  );
}
