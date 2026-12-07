/// <reference lib="webworker" />
/**
 * Import worker: owns the zip readers. The archive never leaves this worker except as
 * individual media Blobs the UI explicitly asks for.
 */
import * as Comlink from 'comlink';
import { buildExport, type Progress } from '../lib/parse/buildExport';
import { ZipVFS, type InputFile } from '../lib/zip/vfs';
import type { ExportData } from '../lib/model';

let vfs: ZipVFS | null = null;

const api = {
  async importFiles(inputs: InputFile[], onProgress: (p: Progress) => void): Promise<ExportData> {
    await vfs?.close();
    vfs = new ZipVFS();
    onProgress({ stage: 'Reading archive…', done: 0, total: inputs.length, fraction: 0 });
    for (const input of inputs) await vfs.add(input);
    const v = vfs;
    return buildExport({ paths: v.paths, readText: (p) => v.readText(p), sources: v.sources }, (p) =>
      onProgress({ ...p, fraction: 0.05 + p.fraction * 0.95 }),
    );
  },

  async getMedia(uri: string): Promise<Blob | null> {
    if (!vfs) return null;
    try {
      return await vfs.readBlob(uri);
    } catch {
      return null;
    }
  },

  hasArchive(): boolean {
    return !!vfs && vfs.paths.length > 0;
  },

  async clear(): Promise<void> {
    await vfs?.close();
    vfs = null;
  },
};

export type ImportWorkerApi = typeof api;
Comlink.expose(api);
