import { NextResponse } from "next/server";
import { execFile } from "child_process";
import { promisify } from "util";
import fs from "fs/promises";
import path from "path";

const execFileAsync = promisify(execFile);

const CONFIG_PATH = path.join(
  process.cwd(),
  "src",
  "data",
  "workspace-config.json"
);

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
    const body = await req.json();

    // Handle optional base64 image or audio upload into public/images/... or public/audio/...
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
      const match = dataUrl.match(
        /^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/
      );
      if (!match) {
        return NextResponse.json(
          { error: "Invalid image data" },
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

    // Save workspace-config.json (and optionally git add/commit/push)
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
        await execFileAsync(
          "git",
          ["add", "src/data/workspace-config.json", "public/images"],
          { cwd }
        );
        const { stdout: statusOut } = await execFileAsync(
          "git",
          ["status", "--porcelain", "src/data/workspace-config.json", "public/images"],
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
