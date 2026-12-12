import { useEffect, useState } from "react";
import type { Exercise, Manifest, ManifestNode } from "../engine/schema";

export type FolderNode = Extract<ManifestNode, { type: "folder" }>;
export type ExNode = Extract<ManifestNode, { type: "exercise" }>;

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url, { cache: "no-cache" });
  if (!r.ok) { const e: any = new Error(`${r.status}`); e.status = r.status; try { e.body = await r.json(); } catch { /* */ } throw e; }
  return r.json();
}

let manifestP: Promise<Manifest> | null = null;
export const loadManifest = (force = false) => (manifestP = !force && manifestP ? manifestP : getJson<Manifest>("/exercises/manifest.json"));
export const loadExercise = (path: string) => getJson<Exercise>(`/exercises/${path}.json`);
export async function loadArchived(id: string, version: number): Promise<Exercise | null> {
  for (const ext of ["md", "html"]) {
    try { return await getJson<Exercise>(`/exercises/_archive/${id}@v${version}.${ext}.json`); } catch { /* thử đuôi khác */ }
  }
  return null;
}

export function flatten(n: ManifestNode, out: ExNode[] = []): ExNode[] {
  if (n.type === "exercise") out.push(n); else n.children.forEach((c) => flatten(c, out));
  return out;
}
export const findFolder = (root: FolderNode, path: string): FolderNode | null => {
  if (root.path === path) return root;
  for (const c of root.children) if (c.type === "folder") { const f = findFolder(c, path); if (f) return f; }
  return null;
};
export const parentPath = (p: string) => p.split("/").slice(0, -1).join("/");
export const baseDir = (p: string) => parentPath(p);

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [s, setS] = useState<{ loading: boolean; data?: T; error?: any }>({ loading: true });
  useEffect(() => {
    let live = true; setS({ loading: true });
    fn().then((data) => live && setS({ loading: false, data }), (error) => live && setS({ loading: false, error }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return s;
}
export const useManifest = () => useAsync(() => loadManifest(), []);
