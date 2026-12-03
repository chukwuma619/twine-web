import { cacheLife, cacheTag } from "next/cache";

const LATEST_RELEASE =
  "https://api.github.com/repos/chukwuma619/twine_app/releases/latest";

export type ReleaseAsset = {
  name: string;
  size: number;
  url: string;
};

export type Release = {
  name: string;
  version: string;
  page: string;
  publishedAt: string;
  assets: ReleaseAsset[];
};

export async function getLatestRelease(): Promise<Release> {
  "use cache";
  cacheLife("hours");
  cacheTag("twine-app-release");

  const response = await fetch(LATEST_RELEASE, {
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": "twine-web",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });

  if (!response.ok) {
    throw new Error(`GitHub releases responded ${response.status}`);
  }

  return parseRelease(await response.json());
}

function parseRelease(value: unknown): Release {
  if (typeof value !== "object" || value === null) {
    throw new Error("GitHub release response was not a release.");
  }

  const record = value as Record<string, unknown>;
  if (
    typeof record.tag_name !== "string" ||
    typeof record.name !== "string" ||
    typeof record.html_url !== "string" ||
    typeof record.published_at !== "string"
  ) {
    throw new Error("GitHub release response was not a release.");
  }

  return {
    name: record.name,
    version: record.tag_name.replace(/^v/, ""),
    page: record.html_url,
    publishedAt: record.published_at,
    assets: readAssets(record.assets),
  };
}

function readAssets(value: unknown): ReleaseAsset[] {
  if (!Array.isArray(value)) return [];

  const assets: ReleaseAsset[] = [];
  for (const item of value) {
    if (typeof item !== "object" || item === null) continue;
    const record = item as Record<string, unknown>;
    if (
      typeof record.name !== "string" ||
      typeof record.size !== "number" ||
      typeof record.browser_download_url !== "string"
    ) {
      continue;
    }
    assets.push({
      name: record.name,
      size: record.size,
      url: record.browser_download_url,
    });
  }
  return assets;
}
