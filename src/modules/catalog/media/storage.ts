import { randomBytes } from "node:crypto";
import {
  access,
  copyFile,
  mkdir,
  mkdtemp,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { mapFilesystemWriteError } from "@/modules/catalog/media/disk-space";
import { resolveMediaRoot } from "@/modules/catalog/media/media-root";
import { resolveSafeMediaAbsolutePath } from "@/modules/catalog/media/paths";

export async function ensureParentDir(filePath: string): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
}

export function stagingNonce(): string {
  return randomBytes(8).toString("hex");
}

export async function writeBufferAtomic(
  absolutePath: string,
  data: Buffer,
): Promise<void> {
  await ensureParentDir(absolutePath);
  const tempPath = `${absolutePath}.${randomBytes(8).toString("hex")}.tmp`;
  try {
    await writeFile(tempPath, data, { flag: "wx" });
    try {
      await rename(tempPath, absolutePath);
    } catch {
      // Windows may block rename-over-existing; fall back to copy + unlink.
      await copyFile(tempPath, absolutePath);
      await rm(tempPath, { force: true });
    }
  } catch (error: unknown) {
    await rm(tempPath, { force: true }).catch(() => undefined);
    mapFilesystemWriteError(error);
  }
}

export async function pathExists(absolutePath: string): Promise<boolean> {
  try {
    await access(absolutePath);
    return true;
  } catch {
    return false;
  }
}

/** Ensures a written media file exists and is a regular readable file. */
export async function assertReadableMediaFile(
  absolutePath: string,
): Promise<void> {
  const info = await stat(absolutePath);
  if (!info.isFile() || info.size <= 0) {
    throw new Error(`Media file missing or empty: ${absolutePath}`);
  }
}

/**
 * Copies an existing file to dest (overwriting). No-op if source is missing.
 */
export async function copyExistingFile(
  sourceAbsolute: string,
  destAbsolute: string,
): Promise<boolean> {
  if (!(await pathExists(sourceAbsolute))) {
    return false;
  }
  await ensureParentDir(destAbsolute);
  try {
    await copyFile(sourceAbsolute, destAbsolute);
    return true;
  } catch (error: unknown) {
    mapFilesystemWriteError(error);
  }
}

/**
 * Promotes a staged file into the live destination (overwrite-safe).
 */
export async function promoteStagedFile(
  stagingAbsolute: string,
  destinationAbsolute: string,
): Promise<void> {
  await ensureParentDir(destinationAbsolute);
  try {
    try {
      await rename(stagingAbsolute, destinationAbsolute);
    } catch {
      await copyFile(stagingAbsolute, destinationAbsolute);
      await rm(stagingAbsolute, { force: true });
    }
  } catch (error: unknown) {
    mapFilesystemWriteError(error);
  }
}

export async function removeAbsoluteFileIfExists(
  absolutePath: string | null | undefined,
): Promise<void> {
  if (!absolutePath) return;
  try {
    await rm(absolutePath, { force: true });
  } catch {
    // Best-effort cleanup
  }
}

export async function removeMediaFileIfExists(
  relativePath: string | null | undefined,
): Promise<void> {
  if (!relativePath) return;
  try {
    const absolute = resolveSafeMediaAbsolutePath(relativePath);
    await rm(absolute, { force: true });
  } catch {
    // Best-effort cleanup — never throw from reconciliation helpers.
  }
}

export async function removeProductMediaDirectory(
  productId: string,
): Promise<void> {
  try {
    const absolute = resolveSafeMediaAbsolutePath(
      path.posix.join("products", productId),
    );
    await rm(absolute, { recursive: true, force: true });
  } catch {
    // Best-effort
  }
}

export async function withTempWorkDir<T>(
  fn: (tempDir: string) => Promise<T>,
): Promise<T> {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "ma-media-"));
  try {
    return await fn(tempDir);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
}

export function mediaAbsoluteFromRelative(relativePath: string): string {
  return resolveSafeMediaAbsolutePath(relativePath, resolveMediaRoot());
}
