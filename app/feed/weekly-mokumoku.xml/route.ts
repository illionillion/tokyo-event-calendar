import { weeklyFeedResponse } from "@/lib/weekly-feed-route";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  return weeklyFeedResponse("mokumoku");
}
