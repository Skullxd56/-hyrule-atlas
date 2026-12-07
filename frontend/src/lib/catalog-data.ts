import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import type { Category, ZeldaRecord } from './zelda';

export type CatalogDataset = Record<Category, ZeldaRecord[]>;

/** Read the canonical backend dataset at request time without bundling its full JSON into Astro. */
export async function readCatalogData(): Promise<CatalogDataset> {
  let directory = process.cwd();
  for (let depth = 0; depth < 6; depth++) {
    try {
      const path = resolve(directory, 'backend', 'src', 'data', 'zelda.json');
      return JSON.parse(await readFile(path, 'utf8')) as CatalogDataset;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      const parent = dirname(directory);
      if (parent === directory) break;
      directory = parent;
    }
  }
  throw new Error('No se encontró backend/src/data/zelda.json desde el directorio del proyecto.');
}

export function releaseTimestamp(value: unknown): number {
  const timestamp = Date.parse(String(value ?? '').trim());
  return Number.isNaN(timestamp) ? Number.MAX_SAFE_INTEGER : timestamp;
}

export function releaseYear(value: unknown): string {
  const timestamp = releaseTimestamp(value);
  return timestamp === Number.MAX_SAFE_INTEGER ? 'Año desconocido' : String(new Date(timestamp).getFullYear());
}
