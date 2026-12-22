// A fresh set of folders for one step, deleted afterwards. A step sees copies, never the originals.
import { chmodSync, mkdirSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { join } from "node:path";
import { undoOnExit } from "./execution.ts";
import { copyFiles, listFiles } from "./files.ts";
import type { Mount } from "./isolation.ts";

export class Stage {
  private readonly root: string;
  private readonly forget: () => void;
  private readonly locked: string[] = [];

  /** Inside the runs folder rather than the system's temporary one, which container engines on macOS do not share. */
  constructor(runsDir: string) {
    mkdirSync(join(runsDir, ".staging"), { recursive: true });
    this.root = realpathSync(mkdtempSync(join(runsDir, ".staging/step-")));
    this.forget = undoOnExit(() => this.delete());
  }

  /** An empty folder the step may write to. */
  writable(name: string): Mount {
    const dir = join(this.root, name);
    mkdirSync(dir);
    chmodSync(dir, 0o777); // a container started by root runs as nobody; the folder above is ours alone
    return { name, dir, writable: true };
  }

  /** A read-only copy of some files. */
  readOnly(name: string, from: string, files?: string[]): Mount {
    const dir = join(this.root, name);
    copyFiles(from, dir, files);
    return this.lock(name, dir);
  }

  /** Makes a folder the harness has filled in read-only. */
  lock(name: string, dir: string): Mount {
    const { files } = listFiles(dir);
    for (const file of files) chmodSync(join(dir, file), 0o444);
    const folders = new Set(files.flatMap((file) => file.split("/").slice(0, -1).map((_, i, parts) => join(dir, ...parts.slice(0, i + 1)))));
    for (const folder of [...folders, dir]) {
      chmodSync(folder, 0o555);
      this.locked.push(folder);
    }
    return { name, dir, writable: false };
  }

  remove(): void {
    this.delete();
    this.forget();
  }

  private delete(): void {
    for (const folder of this.locked.toReversed()) chmodSync(folder, 0o755); // a read-only folder cannot be emptied
    this.locked.length = 0;
    rmSync(this.root, { recursive: true, force: true });
  }
}
