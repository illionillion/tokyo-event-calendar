import path from "node:path";
import { readAssetJson } from "@/lib/asset-json";
import { EVENT_LITE_PATH } from "@/lib/event-data";
import type { EventSummary } from "@/lib/types";

const LITE_FILE = path.join(process.cwd(), "public", "data", "events-lite.json");

/**
 * 全イベントの軽い一覧を、ビルド時に書き出した静的ファイルから読む（Worker にはバンドルしない）。
 * Cloudflare では ASSETS バインディング、それ以外（next start・next dev）は public/ のファイルを読む。
 * リクエストの Host や X-Forwarded-Host では取りにいかない。
 */
export async function loadSummaries(): Promise<EventSummary[]> {
  return readAssetJson<EventSummary[]>(EVENT_LITE_PATH, LITE_FILE);
}
