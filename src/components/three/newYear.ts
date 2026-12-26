export const midnight = Date.parse("2027-01-01T00:00:00+07:00");

export function countdown(now: number, locale: "vi" | "en") {
  const seconds = Math.max(0, Math.ceil((midnight - now) / 1000));
  const values = [
    Math.floor(seconds / 86400),
    Math.floor(seconds / 3600) % 24,
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ];
  const labels = locale === "vi" ? ["Ngày", "Giờ", "Phút", "Giây"] : ["Days", "Hours", "Minutes", "Seconds"];
  return values.map((value, i) => ({ val: String(value).padStart(2, "0"), lbl: labels[i] }));
}

export function drawNewYearSign(ctx: CanvasRenderingContext2D, year: HTMLImageElement, now: number, locale: "vi" | "en") {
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
  countdown(now, locale).forEach(({ val, lbl }, i) => {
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
}
