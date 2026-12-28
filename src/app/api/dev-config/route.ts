import { NextResponse } from "next/server";
import { execFile } from "child_process";
import { promisify } from "util";
import fs from "fs/promises";
import os from "os";
import path from "path";

const execFileAsync = promisify(execFile);

const CONFIG_PATH = path.join(
  process.cwd(),
  "src",
  "data",
  "workspace-config.json"
);

const MAX_GITHUB_FILE_BYTES = 95 * 1024 * 1024; // 95 MB safety margin under GitHub's 100 MB limit

async function scanExtractedWebglDir(
  rootDir: string,
  relPrefix = ""
): Promise<{ htmlFiles: string[]; oversizedFile: string | null }> {
  const entries = await fs.readdir(rootDir, { withFileTypes: true });
  const htmlFiles: string[] = [];
  for (const entry of entries) {
    const abs = path.join(rootDir, entry.name);
    const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      const sub = await scanExtractedWebglDir(abs, rel);
      if (sub.oversizedFile) return { htmlFiles: [], oversizedFile: sub.oversizedFile };
      htmlFiles.push(...sub.htmlFiles);
    } else if (entry.isFile()) {
      const stat = await fs.stat(abs);
      if (stat.size > MAX_GITHUB_FILE_BYTES) {
        return {
          htmlFiles: [],
          oversizedFile: `${rel} (${(stat.size / (1024 * 1024)).toFixed(1)} MB)`,
        };
      }
      if (entry.name.toLowerCase() === "index.html") {
        htmlFiles.push(rel);
      }
    }
  }
  return { htmlFiles, oversizedFile: null };
}

export async function GET() {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { error: "Not available in production" },
      { status: 403 }
    );
  }
  try {
    const raw = await fs.readFile(CONFIG_PATH, "utf8");
    return NextResponse.json(JSON.parse(raw));
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to read config", details: String(err) },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { error: "Not available in production" },
      { status: 403 }
    );
  }

  try {
    const contentType = req.headers.get("content-type") ?? "";

    // 1. Handle multipart WebGL .zip upload -> extract into public/games/<slug>/
    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const zipFile = form.get("webglZip");
      if (!(zipFile instanceof File)) {
        return NextResponse.json(
          { error: "Missing WebGL .zip file" },
          { status: 400 }
        );
      }
      if (!zipFile.name.toLowerCase().endsWith(".zip")) {
        return NextResponse.json(
          { error: "Please upload a .zip archive of the WebGL build" },
          { status: 400 }
        );
      }

      const rawSlug =
        String(form.get("slug") ?? "").trim() ||
        zipFile.name.replace(/\.zip$/i, "");
      const slug =
        rawSlug
          .toLowerCase()
          .replace(/[^a-z0-9_-]+/g, "-")
          .replace(/^-+|-+$/g, "") || `game-${Date.now()}`;

      const tmpZip = path.join(
        os.tmpdir(),
        `ikkun-webgl-${slug}-${Date.now()}.zip`
      );
      const destDir = path.join(process.cwd(), "public", "games", slug);

      try {
        await fs.writeFile(tmpZip, Buffer.from(await zipFile.arrayBuffer()));
        await fs.rm(destDir, { recursive: true, force: true });
        await fs.mkdir(destDir, { recursive: true });
        await execFileAsync("tar", ["-xf", tmpZip, "-C", destDir]);

        const { htmlFiles, oversizedFile } = await scanExtractedWebglDir(destDir);
        if (oversizedFile) {
          await fs.rm(destDir, { recursive: true, force: true });
          return NextResponse.json(
            {
              error: `File ${oversizedFile} exceeds 95 MB (GitHub 100 MB limit). Enable Brotli/Gzip compression in Unity or host on itch.io.`,
            },
            { status: 400 }
          );
        }
        if (htmlFiles.length === 0) {
          await fs.rm(destDir, { recursive: true, force: true });
          return NextResponse.json(
            { error: "No index.html found inside the uploaded WebGL .zip." },
            { status: 400 }
          );
        }

        htmlFiles.sort((a, b) => a.split("/").length - b.split("/").length);
        return NextResponse.json({
          ok: true,
          publicPath: `/games/${slug}/${htmlFiles[0]}`,
        });
      } finally {
        await fs.rm(tmpZip, { force: true }).catch(() => {});
      }
    }

    const body = await req.json();

    // 2. Handle optional base64 image or audio upload into public/images/... or public/audio/...
    if (body.uploadImage) {
      const { folder, filename, dataUrl } = body.uploadImage as {
        folder: "screen" | "icons" | "hero" | "music" | "audio";
        filename: string;
        dataUrl: string;
      };
      const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
      if (folder === "audio") {
        const audioMatch = dataUrl.match(
          /^data:audio\/([a-zA-Z0-9+.-]+);base64,(.+)$/
        );
        if (!audioMatch) {
          return NextResponse.json(
            { error: "Invalid audio data" },
            { status: 400 }
          );
        }
        const dir = path.join(process.cwd(), "public", "audio");
        await fs.mkdir(dir, { recursive: true });
        await fs.writeFile(
          path.join(dir, safeName),
          Buffer.from(audioMatch[2], "base64")
        );
        return NextResponse.json({
          ok: true,
          publicPath: `/audio/${safeName}`,
        });
      }

      const safeFolder =
        folder === "icons"
          ? "icons"
          : folder === "hero"
            ? "hero"
            : folder === "music"
              ? "music"
              : "screen";
      const video = folder === "screen" && dataUrl.startsWith("data:video/");
      const match = video
        ? dataUrl.match(/^data:video\/(mp4|webm);base64,([a-zA-Z0-9+/=]+)$/)
        : dataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
      if (!match || (video && !safeName.toLowerCase().endsWith("." + match[1]))) {
        return NextResponse.json(
          { error: "Invalid image or video data" },
          { status: 400 }
        );
      }
      const dir = path.join(process.cwd(), "public", "images", safeFolder);
      await fs.mkdir(dir, { recursive: true });
      const buffer = Buffer.from(match[2], "base64");
      await fs.writeFile(path.join(dir, safeName), buffer);
      return NextResponse.json({
        ok: true,
        publicPath: `/images/${safeFolder}/${safeName}`,
      });
    }

    // 3. Save workspace-config.json (and optionally git add/commit/push)
    if (body.config) {
      await fs.writeFile(
        CONFIG_PATH,
        JSON.stringify(body.config, null, 2) + "\n",
        "utf8"
      );

      if (!body.autoPush) {
        return NextResponse.json({ ok: true, pushed: false });
      }

      const cwd = process.cwd();
      try {
        const candidatePaths = [
          "src/data/workspace-config.json",
          "public/images",
          "public/audio",
          "public/games",
        ];
        const stagePaths: string[] = [];
        for (const rel of candidatePaths) {
          try {
            await fs.access(path.join(cwd, rel));
            stagePaths.push(rel);
          } catch {
            // skip non-existent optional directory
          }
        }

        await execFileAsync("git", ["add", ...stagePaths], { cwd });
        const { stdout: statusOut } = await execFileAsync(
          "git",
          ["status", "--porcelain", ...stagePaths],
          { cwd }
        );

        if (!statusOut.trim()) {
          return NextResponse.json({
            ok: true,
            pushed: false,
            noChanges: true,
          });
        }

        await execFileAsync(
          "git",
          ["commit", "-m", "chore: update workspace config from Dev Studio"],
          { cwd }
        );
        await execFileAsync("git", ["push", "origin", "main"], { cwd });
        return NextResponse.json({ ok: true, pushed: true });
      } catch (gitErr) {
        return NextResponse.json({
          ok: true,
          pushed: false,
          pushError:
            gitErr instanceof Error ? gitErr.message : String(gitErr),
        });
      }
    }

    return NextResponse.json({ error: "Missing payload" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to save config", details: String(err) },
      { status: 500 }
    );
  }
}
