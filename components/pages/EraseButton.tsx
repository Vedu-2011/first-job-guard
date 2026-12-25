"use client";
import { useState } from "react";
import { clearAll } from "@/lib/client/store";

/** Erases everything the person saved in this browser, after asking once. */
export function EraseButton({ label, ask, done }: { label: string; ask: string; done: string }) {
  const [erased, setErased] = useState(false);
  return (
    <div className="stack-12">
      <button className="btn btn-ink" style={{ maxWidth: 420 }} onClick={() => { if (window.confirm(ask)) { clearAll(); setErased(true); } }}>{label}</button>
      <p role="status">{erased ? done : ""}</p>
    </div>
  );
}
