export type FestiveMode = "newYear" | "tet";

export const midnight = Date.parse("2027-01-01T00:00:00+07:00");

export function countdown(now: number, locale: "vi" | "en", target = midnight) {
  const seconds = Math.max(0, Math.ceil((target - now) / 1000));
  const values = [
    Math.floor(seconds / 86400),
    Math.floor(seconds / 3600) % 24,
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ];
  const labels = locale === "vi" ? ["Ngày", "Giờ", "Phút", "Giây"] : ["Days", "Hours", "Minutes", "Seconds"];
  return values.map((value, i) => ({ val: String(value).padStart(2, "0"), lbl: labels[i] }));
}

function drawGoldBlossom(ctx: CanvasRenderingContext2D, bx: number, by: number, r: number) {
  ctx.fillStyle = "rgba(253, 224, 71, 0.85)";
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(a) * r, by + Math.sin(a) * r, r * 0.62, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(bx, by, r * 0.34, 0, Math.PI * 2);
  ctx.fillStyle = "#7f1d1d";
  ctx.fill();
}

export function drawNewYearSign(
  ctx: CanvasRenderingContext2D,
  year: HTMLImageElement,
  now: number,
  locale: "vi" | "en",
  mode: FestiveMode = "newYear"
) {
  if (mode === "newYear") {
    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, "#171235");
    gradient.addColorStop(1, "#4b2150");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1024, 256);
    ctx.strokeStyle = "#ffb85a";
    ctx.lineWidth = 6;
    ctx.strokeRect(9, 9, 1006, 238);
    ctx.strokeStyle = "#e67963";
    ctx.lineWidth = 2;
    ctx.strokeRect(19, 19, 986, 218);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffdf90";
    ctx.font = "bold 45px sans-serif";
    ctx.fillText(locale === "vi" ? "✦  CHÚC MỪNG NĂM MỚI  ✦" : "✦  HAPPY NEW YEAR  ✦", 512, 61);
    const arrived = now >= midnight;
    const x = arrived ? 512 : 225;
    if (year.naturalWidth) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(year, x - 174, 102, 348, 112);
    } else {
      ctx.font = "bold 100px monospace";
      ctx.fillText("2027", x, 160);
    }
    if (arrived) return;
    countdown(now, locale, midnight).forEach(({ val, lbl }, i) => {
      const cx = 492 + i * 142;
      ctx.fillStyle = "#fff8eb";
      ctx.font = "bold 80px monospace";
      ctx.fillText(val, cx, 145, 130);
      ctx.fillStyle = "#ffc48e";
      ctx.font = "bold 26px sans-serif";
      ctx.fillText(lbl.toUpperCase(), cx, 204);
      ctx.font = "bold 56px monospace";
      if (i < 3) ctx.fillText(":", cx + 71, 145);
    });
    return;
  }

  const gradient = ctx.createLinearGradient(0, 0, 1024, 256);
  gradient.addColorStop(0, "#4a0812");
  gradient.addColorStop(0.5, "#8f131f");
  gradient.addColorStop(1, "#5e0c18");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1024, 256);

  const glow = ctx.createRadialGradient(512, 128, 30, 512, 128, 460);
  glow.addColorStop(0, "rgba(250, 204, 21, 0.16)");
  glow.addColorStop(1, "rgba(250, 204, 21, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1024, 256);

  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 6;
  ctx.strokeRect(9, 9, 1006, 238);
  ctx.strokeStyle = "#fde047";
  ctx.lineWidth = 2;
  ctx.strokeRect(19, 19, 986, 218);

  const corners: [number, number, number, number][] = [
    [19, 19, 1, 1],
    [1005, 19, -1, 1],
    [19, 237, 1, -1],
    [1005, 237, -1, -1],
  ];
  ctx.strokeStyle = "#fde047";
  ctx.lineWidth = 2.5;
  for (const [cx, cy, sx, sy] of corners) {
    ctx.strokeRect(cx + sx * 6, cy + sy * 6, sx * 22, sy * 22);
    ctx.strokeRect(cx + sx * 12, cy + sy * 12, sx * 10, sy * 10);
  }
  drawGoldBlossom(ctx, 64, 62, 10);
  drawGoldBlossom(ctx, 960, 62, 10);
  drawGoldBlossom(ctx, 64, 194, 10);
  drawGoldBlossom(ctx, 960, 194, 10);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fef08a";
  ctx.font = "bold 40px sans-serif";
  ctx.fillText(
    locale === "vi" ? "✦  CHÚC MỪNG TẾT ĐINH MÙI  ✦" : "✦  HAPPY LUNAR NEW YEAR  ✦",
    512,
    54
  );
  if (year.naturalWidth) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(year, 512 - 174, 82, 348, 112);
  } else {
    ctx.font = "bold 96px monospace";
    ctx.fillText("2027", 512, 138);
  }
  ctx.fillStyle = "#fde047";
  ctx.font = "bold 26px sans-serif";
  ctx.fillText(
    locale === "vi"
      ? "AN KHANG THỊNH VƯỢNG · VẠN SỰ NHƯ Ý"
      : "YEAR OF THE FIRE GOAT · PROSPERITY & PEACE",
    512,
    212
  );
}
