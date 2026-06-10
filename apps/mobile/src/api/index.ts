import { MockApiClient } from "./mockClient";
import { RealApiClient } from "./realClient";
import type { ApiClient } from "./types";

/**
 * EXPO_PUBLIC_API_MODE=mock  -> fully offline demo (default)
 * EXPO_PUBLIC_API_MODE=real  -> talks to apps/api at EXPO_PUBLIC_API_URL
 */
const MODE = (process.env.EXPO_PUBLIC_API_MODE ?? "mock") === "real" ? "real" : "mock";

let client: ApiClient | null = null;

export function getApi(): ApiClient {
  if (!client) {
    client = MODE === "real" ? new RealApiClient() : new MockApiClient();
  }
  return client;
}

export const API_MODE = MODE;
export type { ApiClient } from "./types";
