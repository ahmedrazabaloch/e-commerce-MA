import { open, type FileHandle } from "node:fs/promises";

export interface CancelSafeFileStreamOptions {
  /** Inclusive start byte offset (defaults to 0). */
  start?: number;
  /** Inclusive end byte offset (defaults to reading until EOF). */
  end?: number;
  /** Read chunk size in bytes (defaults to 64 KiB). */
  chunkSize?: number;
}

const DEFAULT_CHUNK_SIZE = 64 * 1024;

/**
 * Creates a Web ReadableStream backed by an explicit FileHandle that safely
 * ignores late read completions after stream cancellation and avoids
 * Node's Readable.toWeb "Controller is already closed" race on client aborts.
 */
export function createCancelSafeFileStream(
  absolutePath: string,
  options: CancelSafeFileStreamOptions = {},
): ReadableStream<Uint8Array> {
  const start = options.start ?? 0;
  const end = options.end;
  const chunkSize = options.chunkSize ?? DEFAULT_CHUNK_SIZE;

  let handle: FileHandle | null = null;
  let openPromise: Promise<FileHandle> | null = null;
  let inFlightRead: Promise<unknown> | null = null;
  let closingPromise: Promise<void> | null = null;
  let position = start;
  let cancelled = false;
  let closed = false;

  function closeHandle(): Promise<void> {
    if (closingPromise) {
      return closingPromise;
    }

    closingPromise = (async () => {
      if (openPromise && !handle) {
        handle = await openPromise.catch(() => null);
        openPromise = null;
      }
      if (inFlightRead) {
        await inFlightRead.catch(() => undefined);
      }
      const activeHandle = handle;
      handle = null;
      if (activeHandle) {
        await activeHandle.close().catch(() => undefined);
      }
    })();

    return closingPromise;
  }

  function finishController(
    controller: ReadableStreamDefaultController<Uint8Array>,
  ): void {
    if (cancelled || closed) {
      return;
    }
    closed = true;
    try {
      controller.close();
    } catch {
      // Controller already closed or errored concurrently.
    }
  }

  function errorController(
    controller: ReadableStreamDefaultController<Uint8Array>,
    error: unknown,
  ): void {
    if (cancelled || closed) {
      return;
    }
    closed = true;
    try {
      controller.error(error);
    } catch {
      // Controller already closed or errored concurrently.
    }
  }

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (cancelled || closed) {
        return;
      }

      if (end !== undefined && position > end) {
        finishController(controller);
        await closeHandle();
        return;
      }

      try {
        if (!handle) {
          const opening = open(absolutePath, "r");
          openPromise = opening;
          handle = await opening;
          openPromise = null;
          if (cancelled || closed) {
            await closeHandle();
            return;
          }
        }

        const toRead =
          end !== undefined
            ? Math.min(chunkSize, end - position + 1)
            : chunkSize;

        if (toRead <= 0) {
          finishController(controller);
          await closeHandle();
          return;
        }

        const buffer = new Uint8Array(toRead);
        const readPromise = handle.read(buffer, 0, toRead, position);
        inFlightRead = readPromise;
        const result = await readPromise;
        inFlightRead = null;

        if (cancelled || closed) {
          await closeHandle();
          return;
        }

        if (result.bytesRead === 0) {
          finishController(controller);
          await closeHandle();
          return;
        }

        position += result.bytesRead;
        const chunk =
          result.bytesRead === buffer.length
            ? buffer
            : buffer.subarray(0, result.bytesRead);

        try {
          controller.enqueue(chunk);
        } catch {
          cancelled = true;
          await closeHandle();
          return;
        }

        if (end !== undefined && position > end) {
          finishController(controller);
          await closeHandle();
        }
      } catch (error) {
        inFlightRead = null;
        openPromise = null;
        await closeHandle();
        errorController(controller, error);
      }
    },

    async cancel() {
      cancelled = true;
      await closeHandle();
    },
  });
}
