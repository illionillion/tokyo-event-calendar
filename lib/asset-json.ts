import { readFile } from "node:fs/promises";

/** ASSETS はパスだけ見る。リクエストの Host は使わない。 */
export const ASSET_ORIGIN = "https://assets.local";

type AssetsBinding = { fetch: (input: Request | string) => Promise<Response> };

type CloudflareContext = { env?: { ASSETS?: AssetsBinding } };

/**
 * OpenNext（Cloudflare）の ASSETS バインディング。
 * `getCloudflareContext()` と同じ `Symbol.for("__cloudflare-context__")` を読む（`lib/crawler-data.ts` と同じ）。
 */
export function getAssetsBinding(): AssetsBinding | null {
  const context = (globalThis as Record<symbol, unknown>)[Symbol.for("__cloudflare-context__")] as
    | CloudflareContext
    | undefined;
  return context?.env?.ASSETS ?? null;
}

export async function readAssetJson<T>(assetPath: string, localPath: string): Promise<T> {
  const assets = getAssetsBinding();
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