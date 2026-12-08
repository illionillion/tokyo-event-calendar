/**
 * `data/events.json` から週次 RSS（LT / もくもく）を `public/feed/` へ書き出す。
 * 定期実行は `.github/workflows/promo-videos.yml` と土曜追補の `weekly-feeds-saturday.yml`。
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { todayKey } from "../lib/dates";
import { omitEventsEndedBeyondRetention } from "../lib/event-retention";
import { materializeEvents } from "../lib/events";
import type { EventSnapshot } from "../lib/types";
import { writeWeeklyFeedFiles } from "../lib/weekly-feed-build";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = path.join(rootDir, "public");

async function main(): Promise<void> {
  const snapshot = JSON.parse(
    await readFile(path.join(rootDir, "data", "events.json"), "utf8")
  ) as EventSnapshot;
  const now = new Date();
  const retained = omitEventsEndedBeyondRetention(snapshot.events, now);
  const events = materializeEvents(todayKey(now), retained);
  await writeWeeklyFeedFiles(publicDir, events, now);
  console.log("週次 RSS を書き出しました: public/feed/weekly-{lt,mokumoku}.xml");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
