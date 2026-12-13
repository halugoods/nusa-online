import { NextResponse } from "next/server";

export const revalidate = 300; // Auto-refresh setiap 5 menit (ISR)

const VARIANT_REPOS = [
  { id: "nusa-kelontong", slug: "kelontong", repo: "halugoods/nusa-kelontong" },
  { id: "nusa-fnb", slug: "fnb", repo: "halugoods/nusa-fnb" },
  { id: "nusa-laundry", slug: "laundry", repo: "halugoods/nusa-laundry" },
  { id: "nusa-bengkel", slug: "bengkel", repo: "halugoods/nusa-bengkel" },
  { id: "nusa-salon", slug: "salon", repo: "halugoods/nusa-salon" },
  { id: "nusa-apotek", slug: "apotek", repo: "halugoods/nusa-apotek" },
  { id: "nusa-fotocopy", slug: "fotocopy", repo: "halugoods/nusa-fotocopy" },
  { id: "nusa-servis", slug: "servis", repo: "halugoods/nusa-servis" },
] as const;

export interface ReleaseApkAsset {
  name: string;
  url: string;
  sizeBytes: number;
  sizeLabel: string;
  downloadCount: number;
}

export interface VariantLiveRelease {
  id: string;
  slug: string;
  repo: string;
  tag: string;
  version: string;
  build: number;
  publishedAt: string | null;
  releaseUrl: string;
  changelog: string[];
  proApk: ReleaseApkAsset | null;
  liteApk: ReleaseApkAsset | null;
  source: "github" | "fallback";
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "—";
  const mb = bytes / (1024 * 1024);
  if (mb >= 10) return `${Math.round(mb)} MB`;
  return `${mb.toFixed(1)} MB`;
}

function parseTag(tag: string): { version: string; build: number } {
  const clean = tag.replace(/^v/i, "").trim();
  const [ver, bld] = clean.split("+");
  const buildNum = parseInt(bld || "0", 10);
  return {
    version: ver || "2.3.1",
    build: Number.isFinite(buildNum) ? buildNum : 0,
  };
}

function parseChangelog(body: string): string[] {
  if (!body) return [];
  return body
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim().replace(/^[-*•]\s+/, ""))
    .filter((l) => l.length > 4 && !l.startsWith("#") && !l.startsWith("```"))
    .slice(0, 8);
}

async function fetchOneVariant(v: (typeof VARIANT_REPOS)[number]): Promise<VariantLiveRelease> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "NusaOnlinePortal/2.3.1",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  try {
    const res = await fetch(`https://api.github.com/repos/${v.repo}/releases/latest`, {
      headers,
      next: { revalidate: 300 },
    });
    if (!res.ok) throw new Error(`GH ${res.status}`);
    const data = (await res.json()) as any;
    const tag = String(data.tag_name ?? "");
    const { version, build } = parseTag(tag);
    const assets: any[] = Array.isArray(data.assets) ? data.assets : [];

    const toAsset = (a: any): ReleaseApkAsset => ({
      name: String(a.name ?? ""),
      url: String(a.browser_download_url ?? ""),
      sizeBytes: Number(a.size ?? 0),
      sizeLabel: formatBytes(Number(a.size ?? 0)),
      downloadCount: Number(a.download_count ?? 0),
    });

    const proRaw =
      assets.find((a) => String(a.name).toLowerCase() === `${v.id}.apk`) ??
      assets.find(
        (a) =>
          String(a.name).toLowerCase().endsWith(".apk") &&
          !String(a.name).toLowerCase().includes("lite"),
      );
    const liteRaw =
      assets.find((a) => String(a.name).toLowerCase() === `${v.id}_lite.apk`) ??
      assets.find(
        (a) =>
          String(a.name).toLowerCase().endsWith(".apk") &&
          String(a.name).toLowerCase().includes("lite"),
      );

    return {
      id: v.id,
      slug: v.slug,
      repo: v.repo,
      tag: tag || "v2.3.1+180",
      version,
      build,
      publishedAt: data.published_at ?? null,
      releaseUrl: String(data.html_url ?? `https://github.com/${v.repo}/releases/latest`),
      changelog: parseChangelog(String(data.body ?? "")),
      proApk: proRaw ? toAsset(proRaw) : null,
      liteApk: liteRaw ? toAsset(liteRaw) : null,
      source: "github",
    };
  } catch {
    return {
      id: v.id,
      slug: v.slug,
      repo: v.repo,
      tag: "latest",
      version: "2.3.1",
      build: 180,
      publishedAt: null,
      releaseUrl: `https://github.com/${v.repo}/releases/latest`,
      changelog: [],
      proApk: {
        name: `${v.id}.apk`,
        url: `https://github.com/${v.repo}/releases/latest/download/${v.id}.apk`,
        sizeBytes: 0,
        sizeLabel: "Pro",
        downloadCount: 0,
      },
      liteApk: {
        name: `${v.id}_lite.apk`,
        url: `https://github.com/${v.repo}/releases/latest/download/${v.id}_lite.apk`,
        sizeBytes: 0,
        sizeLabel: "Lite",
        downloadCount: 0,
      },
      source: "fallback",
    };
  }
}

export async function GET() {
  const releases = await Promise.all(VARIANT_REPOS.map(fetchOneVariant));
  return NextResponse.json(
    {
      ok: true,
      syncedAt: new Date().toISOString(),
      releases,
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    },
  );
}
