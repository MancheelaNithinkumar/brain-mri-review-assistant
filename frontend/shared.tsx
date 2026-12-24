import React, { useState, useEffect } from "react";
import axios from "axios";
import type { Result } from "./src";
export const cache = new Map<string, Result>(),
  files = new Map<string, File>();
export const refresh = () => window.dispatchEvent(new Event("updated"));
export const retain = () => localStorage.retain === "true";
export function remember(r: Result, f: File) {
  cache.set(r.id, r);
  files.set(r.id, f);
  while (cache.size > 12) {
    const id = Array.from(cache.keys())[0];
    cache.delete(id);
    files.delete(id);
  }
  refresh();
}
export function useData<T>(path: string, tick = 0) {
  const [value, set] = useState<T>();
  useEffect(() => {
    const c = new AbortController();
    axios
      .get("/api/v1/" + path, { signal: c.signal, timeout: 7000 })
      .then((x) => set(x.data))
      .catch(() => {
        if (!c.signal.aborted) set(undefined);
      });
    return () => c.abort();
  }, [tick, path]);
  return value;
}
export const pct = (v: number) => (v * 100).toFixed(2) + "%";
export const pretty = (x: string) =>
  x === "notumor" ? "No tumor" : x[0].toUpperCase() + x.slice(1);
export const labels = ["glioma", "meningioma", "notumor", "pituitary"];
export function Filter({
  value,
  set,
}: {
  value: string;
  set: (v: string) => void;
}) {
  return (
    <select
      aria-label="Class filter"
      value={value}
      onChange={(e) => set(e.target.value)}
    >
      <option value="">All classes</option>
      {labels.map((k) => (
        <option value={k} key={k}>
          {pretty(k)}
        </option>
      ))}
    </select>
  );
}
export function download(name: string, text: string) {
  const a = document.createElement("a");
  a.download = name;
  a.href = URL.createObjectURL(new Blob([text]));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
