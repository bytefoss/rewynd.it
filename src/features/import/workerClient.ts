import * as Comlink from 'comlink';
import type { ImportWorkerApi } from '../../workers/import.worker';

let worker: Worker | null = null;
let api: Comlink.Remote<ImportWorkerApi> | null = null;

export function getWorker(): Comlink.Remote<ImportWorkerApi> {
  if (!api) {
    worker = new Worker(new URL('../../workers/import.worker.ts', import.meta.url), { type: 'module', name: 'import' });
    api = Comlink.wrap<ImportWorkerApi>(worker);
  }
  return api;
}

export function terminateWorker() {
  worker?.terminate();
  worker = null;
  api = null;
}

export { Comlink };
