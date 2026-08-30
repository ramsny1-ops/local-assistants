import { resolve, sep } from "node:path";

export function resolveInside(root: string, relativePath: string) {
  const candidate = resolve(root, relativePath || ".");
  const normalizedRoot = resolve(root);
  if (candidate !== normalizedRoot && !candidate.startsWith(`${normalizedRoot}${sep}`)) {
    throw new Error("Path escapes the configured workspace");
  }
  return candidate;
}
