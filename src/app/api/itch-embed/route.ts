import { NextResponse } from "next/server";

const ITCH_PAGE_RE = /^https:\/\/([a-z0-9-]+)\.itch\.io\/([a-z0-9_-]+)$/i;
const ITCH_UPLOAD_RE = /^https:\/\/itch\.io\/embed-upload\/([0-9]+)$/i;
const UPLOAD_ID_FROM_CDN_RE =
  /https:\/\/(?:html-classic\.itch\.zone|v6p9d9t4\.ssl\.hwcdn\.net)\/html\/([0-9]+)\//i;
const UPLOAD_ID_FROM_EMBED_RE = /itch\.io\/embed-upload\/([0-9]+)/i;

function unescapeHtmlAndJson(raw: string): string {
  return raw
    .replace(/\\u0026/g, "&")
    .replace(/\\\//g, "/")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function fallbackHtml(pageUrl: string, message: string): NextResponse {
  const safeHref = pageUrl.replace(/"/g, "&quot;");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><style>body{margin:0;height:100vh;display:grid;place-items:center;background:#0b0d18;color:#e2e8f0;font:13px/1.6 ui-monospace,monospace;text-align:center;padding:24px}a{display:inline-block;margin-top:12px;padding:8px 16px;border-radius:999px;background:#7856c9;color:#fff;text-decoration:none}</style></head><body><div><div>${message}</div><a href="${safeHref}" target="_blank" rel="noopener noreferrer">Open on itch.io ↗</a></div></body></html>`;
  return new NextResponse(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const rawUrl = (searchParams.get("url") ?? "").trim().replace(/\/$/, "");

  const directUpload = rawUrl.match(ITCH_UPLOAD_RE);
  if (directUpload?.[1]) {
    return NextResponse.redirect(
      `https://itch.io/embed-upload/${directUpload[1]}?color=0b0d18`,
      { status: 307, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (!ITCH_PAGE_RE.test(rawUrl)) {
    return NextResponse.json({ error: "Invalid itch.io URL" }, { status: 400 });
  }

  try {
    const res = await fetch(rawUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; IkkunOS/1.0)" },
      next: { revalidate: 300 },
    });
    if (!res.ok) {
      return fallbackHtml(
        rawUrl,
        `itch.io returned HTTP ${res.status} for this game.`
      );
    }

    const decoded = unescapeHtmlAndJson(await res.text());
    const uploadId =
      decoded.match(UPLOAD_ID_FROM_CDN_RE)?.[1] ??
      decoded.match(UPLOAD_ID_FROM_EMBED_RE)?.[1];
    if (uploadId) {
      // Redirect to itch.io's official embed-upload player so htmlgame.js sees itch.io as parent origin instead of redirecting to embed-hotlink info card
      return NextResponse.redirect(
        `https://itch.io/embed-upload/${uploadId}?color=0b0d18`,
        { status: 307, headers: { "Cache-Control": "no-store" } }
      );
    }

    return fallbackHtml(
      rawUrl,
      "No public HTML5/WebGL build was found on this itch.io page."
    );
  } catch {
    return fallbackHtml(rawUrl, "Unable to reach itch.io right now.");
  }
}
