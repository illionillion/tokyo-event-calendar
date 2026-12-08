/// <reference types="@cloudflare/workers-types" />

interface AnalyticsBindings {
  ANALYTICS: AnalyticsEngineDataset;
  OWNER_TOKEN?: string;
}
