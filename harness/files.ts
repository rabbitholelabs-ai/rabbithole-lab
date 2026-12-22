// Reading, hashing and copying folders whose contents nobody has vouched for yet.
import { createHash } from "node:crypto";
import { chmodSync, constants, copyFileSync, closeSync, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";

export interface Problem {
  code: string;
  message: string;
}

/** Left behind by the operating system or by Python. Never part of a package, a submission or a hash. */
const LITTER = new Set([".DS_Store", "__pycache__"]);

export interface Listing {
  /** Regular files, as sorted paths with forward slashes. */
  files: string[];
  /** Symbolic links, devices, sockets: anything that is neither a file nor a folder. */
  irregular: string[];
}

export function listFiles(root: string): Listing {
  const files: string[] = [];
  const irregular: string[] = [];
  const walk = (prefix: string): void => {
    for (const entry of readdirSync(join(root, prefix), { withFileTypes: true })) {
      if (LITTER.has(entry.name)) continue;
      const path = prefix + entry.name;
      if (entry.isDirectory()) walk(path + "/");
      else if (entry.isFile()) files.push(path);
      else irregular.push(path);
    }
  };
  walk("");
  return { files: files.sort(), irregular: irregular.sort() };
}

export const sha256 = (data: string | Uint8Array): string => `sha256:${createHash("sha256").update(data).digest("hex")}`;

/** One hash for a set of files: their paths and contents, not their dates or permissions. */
export function hashFiles(root: string, files: string[]): string {
  return sha256([...files].sort().map((path) => `${sha256(readFileSync(join(root, path)))}  ${path}\n`).join(""));
}

/** A relative path that stays inside its folder, written one way only. */
export function isSafePath(path: string): boolean {
  return path.length > 0 && !/[\\\0]/.test(path) && path.split("/").every((part) => part !== "" && part !== "." && part !== "..");
}

export function isFile(path: string): boolean {
  return lstatSync(path, { throwIfNoEntry: false })?.isFile() ?? false;
}

export function isDirectory(path: string): boolean {
  return lstatSync(path, { throwIfNoEntry: false })?.isDirectory() ?? false;
}

/** Copies regular files only, so a link can never pull in something from outside the folder. */
export function copyFiles(from: string, to: string, files: string[] = listFiles(from).files): void {
  mkdirSync(to, { recursive: true });
  for (const path of files) {
    mkdirSync(dirname(join(to, path)), { recursive: true });
    copyFileSync(join(from, path), join(to, path));
    chmodSync(join(to, path), 0o644);
  }
}

/** Reads a small regular file without following a link. Untrusted code may have written it. */
export function readUntrusted(path: string, maxBytes: number): string {
  const file = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stat = fstatSync(file);
    if (!stat.isFile()) throw new Error("not a regular file");
    if (stat.size > maxBytes) throw new Error(`larger than ${maxBytes} bytes`);
    return readFileSync(file, "utf8");
  } finally {
    closeSync(file);
  }
}
