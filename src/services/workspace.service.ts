import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync, rmSync } from "node:fs";
import { dirname, relative } from "node:path";
import { env } from "../config/env.ts";
import { APP } from "../constants/app.ts";
import { resolveInside } from "../utils/files.ts";

mkdirSync(env.workspaceDir, { recursive: true });

const ignored = new Set(["node_modules", ".git", ".cache", "dist", "build"]);

export class WorkspaceService {
  list(path = "") {
    const target = resolveInside(env.workspaceDir, path);
    return readdirSync(target, { withFileTypes: true })
      .filter((item) => !ignored.has(item.name))
      .map((item) => {
        const full = resolveInside(target, item.name);
        return { name: item.name, path: relative(env.workspaceDir, full), type: item.isDirectory() ? "directory" : "file", bytes: item.isFile() ? statSync(full).size : 0 };
      })
      .sort((a, b) => a.type === b.type ? a.name.localeCompare(b.name) : a.type === "directory" ? -1 : 1);
  }

  read(path: string) {
    const target = resolveInside(env.workspaceDir, path);
    const stats = statSync(target);
    if (!stats.isFile()) throw new Error("Path is not a file");
    if (stats.size > APP.MAX_WORKSPACE_FILE_BYTES) throw new Error("File is too large for the editor");
    return { path, content: readFileSync(target, "utf8"), bytes: stats.size, modifiedAt: stats.mtime.toISOString() };
  }

  write(path: string, content: string) {
    const target = resolveInside(env.workspaceDir, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content, "utf8");
    return this.read(path);
  }

  createFolder(path: string) {
    const target = resolveInside(env.workspaceDir, path);
    mkdirSync(target, { recursive: true });
    return { path, created: true };
  }

  delete(path: string) {
    const target = resolveInside(env.workspaceDir, path);
    rmSync(target, { recursive: true, force: true });
    return { path, deleted: true };
  }

  search(query: string) {
    const results: Array<{ path: string; line: number; text: string }> = [];
    const walk = (dir: string) => {
      for (const item of readdirSync(dir, { withFileTypes: true })) {
        if (ignored.has(item.name) || results.length >= APP.MAX_SEARCH_RESULTS) continue;
        const full = resolveInside(dir, item.name);
        if (item.isDirectory()) { walk(full); continue; }
        const stats = statSync(full);
        if (stats.size > APP.MAX_WORKSPACE_FILE_BYTES) continue;
        let content = "";
        try { content = readFileSync(full, "utf8"); } catch { continue; }
        content.split("\n").forEach((line, index) => {
          if (results.length < APP.MAX_SEARCH_RESULTS && line.toLowerCase().includes(query.toLowerCase())) {
            results.push({ path: relative(env.workspaceDir, full), line: index + 1, text: line.trim().slice(0, 220) });
          }
        });
      }
    };
    walk(env.workspaceDir);
    return results;
  }
}

export const workspaceService = new WorkspaceService();
