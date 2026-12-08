import { readFile } from "node:fs/promises";
import path from "node:path";
import { EVENT_INDEX_PATH, dayDataPath, type EventIndex } from "@/lib/event-data";
import type { Event } from "@/lib/types";

/** ASSETS はパスだけ見る。リクエストの Host は使わない。 */
const ASSET_ORIGIN = "https://assets.local";
const INDEX_FILE = path.join(process.cwd(), "public", EVENT_INDEX_PATH.slice(1));
const dayFile = (date: string) =>
  path.join(process.cwd(), "public", dayDataPath(date).slice(1));

type AssetsBinding = { fetch: (input: Request | string) => Promise<Response> };

function assetsBinding(): AssetsBinding | null {
  const context = (globalThis as Record<symbol, unknown>)[Symbol.for("__cloudflare-context__")] as
    | { env?: { ASSETS?: AssetsBinding } }
    | undefined;
  return context?.env?.ASSETS ?? null;
}

async function readAssetJson<T>(assetPath: string, localPath: string): Promise<T> {
  const assets = assetsBinding();
  if (!assets) {
    try {
      return JSON.parse(await readFile(localPath, "utf8")) as T;
    } catch (error) {
      const code =
        error && typeof error === "object" && "code" in error ? String(error.code) : "read";
      throw new Error(`イベントデータを読み込めませんでした（${code}）`);
    }
  }

  const response = await assets.fetch(new URL(assetPath, ASSET_ORIGIN).toString());
  if (!response.ok) {
    throw new Error(`イベントデータを読み込めませんでした（${response.status}）`);
  }
  return (await response.json()) as T;
}

export async function loadEventIndex(): Promise<EventIndex> {
  return readAssetJson<EventIndex>(EVENT_INDEX_PATH, INDEX_FILE);
}

export async function loadEventsForDates(dates: readonly string[]): Promise<Event[]> {
  if (dates.length === 0) return [];
  const lists = await Promise.all(
    dates.map((date) => readAssetJson<Event[]>(dayDataPath(date), dayFile(date)))
  );
  return lists.flat();
}

/** 索引に載っている全日分のイベントを、開始日順で返す。 */
export async function loadAllEvents(): Promise<Event[]> {
  const index = await loadEventIndex();
  const dates = Object.keys(index.dates).sort();
  return loadEventsForDates(dates);
}