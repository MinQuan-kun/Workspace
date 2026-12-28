import type { LaptopEgg } from "./rigConfig";
import type { Preview } from "./useLaptopEgg";

function clock(minutes: number) {
  return [Math.floor(minutes / 60), minutes % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}

export function LaptopEggSettings({
  vi,
  config,
  update,
  preview,
  setPreview,
  slot,
  valid,
  failed,
}: {
  vi: boolean;
  config: LaptopEgg;
  update: (patch: Partial<LaptopEgg>) => void;
  preview: Preview;
  setPreview: (mode: Preview) => void;
  slot: { start: number; end: number } | null;
  valid: boolean;
  failed: boolean;
}) {
  const t = (vn: string, en: string) => (vi ? vn : en);
  function choices<T extends string>(
    label: string,
    values: [T, string][],
    selected: T,
    select: (value: T) => void,
  ) {
    return (
      <div className="space-y-1.5" role="group" aria-label={label}>
        <p className="text-muted">{label}</p>
        <div className="flex rounded-xl bg-void/60 p-1">
          {values.map(([value, text]) => (
            <button
              type="button"
              key={value}
              aria-pressed={selected === value}
              onClick={() => select(value)}
              className="flex-1 rounded-lg py-1.5 hover:bg-white/10 aria-pressed:bg-spectral/20 aria-pressed:text-spectral cursor-pointer"
            >
              {text}
            </button>
          ))}
        </div>
      </div>
    );
  }
  return (
    <section className="space-y-3 rounded-2xl border border-lavender/25 bg-lavender/5 p-3 text-xs text-light">
      <label className="flex justify-between items-center font-mono text-lavender cursor-pointer">
        Easter Eggs · Laptop
        <input
          type="checkbox"
          checked={config.enabled}
          onChange={(e) => update({ enabled: e.target.checked })}
          className="accent-[#a48ae9] size-4"
        />
      </label>
      {choices<LaptopEgg["trigger"]>(
        t("Kích hoạt", "Trigger"),
        [
          ["visit", t("Theo phiên", "Visit")],
          ["time", t("Theo giờ", "Time")],
          ["combined", t("Kết hợp", "Combined")],
        ],
        config.trigger,
        (trigger) => update({ trigger }),
      )}
      {config.trigger !== "time" && (
        <label className="block">
          <span className="float-right text-spectral font-mono">
            {config.probability}%
          </span>
          {t("Xác suất mỗi phiên", "Chance per session")}
          <input
            type="range"
            min={0}
            max={100}
            value={config.probability}
            onChange={(e) => update({ probability: +e.target.value })}
            className="w-full accent-[#a48ae9] mt-1.5"
          />
        </label>
      )}
      {config.trigger !== "visit" && (
        <div>
          <label className="block">
            <span className="float-right text-spectral font-mono">
              {config.minutes} {t("phút", "min")}
            </span>
            {t("Khung giờ ngẫu nhiên", "Random daily window")}
            <input
              type="range"
              min={5}
              max={60}
              step={5}
              value={config.minutes}
              onChange={(e) => update({ minutes: +e.target.value })}
              className="w-full accent-[#a48ae9] mt-1.5"
            />
          </label>
          {slot && (
            <p className="text-muted font-mono text-[11px]">
              {t("Hôm nay", "Today")} · {clock(slot.start)}–{clock(slot.end)}{" "}
              (UTC+7)
            </p>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        {(
          [
            ["react", t("Mita phản ứng", "Mita reaction")],
            ["fade", t("Mờ dần", "Fade")],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="flex gap-1.5 items-center cursor-pointer">
            <input
              type="checkbox"
              className="accent-[#a48ae9]"
              checked={config[key]}
              onChange={(e) => update({ [key]: e.target.checked })}
            />
            {label}
          </label>
        ))}
      </div>
      {choices<Preview>(
        t("Xem thử trên laptop", "Preview on laptop"),
        [
          ["normal", t("Thường", "Normal")],
          ["secret", t("Bí mật", "Secret")],
          ["auto", t("Tự động", "Auto")],
        ],
        preview,
        setPreview,
      )}
      {!valid ? (
        <p className="text-amber-300">
          {t(
            "Chọn hai hình nền khác nhau.",
            "Choose two different wallpapers.",
          )}
        </p>
      ) : failed ? (
        <p role="alert" className="text-amber-300">
          {t(
            "Không tải được nền bí mật. Đang dùng nền thường.",
            "Secret unavailable. Showing the normal wallpaper.",
          )}
        </p>
      ) : (
        <p className="text-muted text-[11px]">
          {t(
            "Đóng Dev Studio để kết thúc xem thử.",
            "Close Dev Studio to end the preview.",
          )}
        </p>
      )}
    </section>
  );
}
