import { useEffect, useState, useRef } from "react";
import {
  Hand,
  MessageCircle,
  Footprints,
  Shirt,
  Bed,
  Heart,
  Settings2,
  X,
} from "lucide-react";
import type { MitaSettings, MitaAction, createMita } from "./mita";
import type { TimeOfDay } from "./roomLighting";
import styles from "./MitaPanel.module.css";

const storageKey = "ikkun.mita.v1";

function MitaHairpins() {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true">
      <g transform="rotate(24 12 12)">
        {[8, 16].map((y) => (
          <g key={y} transform={`translate(0 ${y})`}>
            <path fill="#ff737b" d="M5-3 19-2.3a2.3 2.3 0 0 1 0 4.6L5 3a3 3 0 0 1 0-6Z" />
            <circle cx="5" r="1.25" fill="#ffe1cf" />
            <path d="M9 0h9" stroke="#792f52" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        ))}
      </g>
    </svg>
  );
}

function preferences(): MitaSettings {
  let saved: Partial<MitaSettings> = {};
  try {
    saved = JSON.parse(localStorage.getItem(storageKey) ?? "{}") ?? {};
  } catch {}
  return {
    form: saved.form === "chibi" || saved.form === "long" ? saved.form : "mita",
    outfit:
      saved.outfit === "day" || saved.outfit === "sleep"
        ? saved.outfit
        : "auto",
    roam: saved.roam !== false,
    visible: saved.visible !== false,
  };
}
const lines = {
  day: [
    [
      "Nắng đẹp quá! Mình mở rèm nhé?",
      "Such a lovely morning! Shall we open the curtains?",
    ],
    ["Hôm nay cậu định làm gì thế?", "What are you working on today?"],
  ],
  afternoon: [
    [
      "Nghỉ tay một chút đi, tớ vừa pha trà đấy.",
      "Take a break. I just made tea.",
    ],
    ["Có nắng chiều trên thảm kìa!", "Look at the afternoon light on the rug!"],
  ],
  night: [
    [
      "Khuya rồi, nhớ lưu code trước khi ngủ nha!",
      "It’s late. Save your work before bed!",
    ],
    [
      "Đèn bàn ấm ghê. Đọc manga với tớ nhé?",
      "The light is so cozy. Want to read manga with me?",
    ],
  ],
  newYear: [
    "Chúc mừng năm mới! Cùng ngắm pháo hoa nhé!",
    "Happy New Year! Let’s watch the fireworks!",
  ],
  tet: [
    [
      "Chúc mừng Tết Đinh Mùi 2027! An khang thịnh vượng nha!",
      "Happy Lunar New Year 2027! Wishing you peace and prosperity!",
    ],
    [
      "Cậu ăn thử bánh chưng với mứt Tết trên bàn đi, tớ mới bày đó!",
      "Try the bánh chưng and Tết sweets on the desk—I just set them out!",
    ],
    [
      "Hoa đào nở đẹp quá! Đừng quên mở bao lì xì lấy hên đầu năm nhé!",
      "The peach blossoms look lovely! Don’t forget your lucky red envelope!",
    ],
  ],
  christmas: [
    "Giáng sinh vui vẻ! Cậu đoán trong hộp quà có gì?",
    "Merry Christmas! Guess what’s in the gift box!",
  ],
} as const;
const actions = [
  ["wave", Hand, "Chào Mita", "Say hi"],
  ["chat", MessageCircle, "Trò chuyện", "Chat"],
  ["come", Footprints, "Đến đây", "Come here"],
  ["change", Shirt, "Thay trang phục", "Change outfit"],
  ["rest", Bed, "Đi nghỉ", "Go rest"],
] as const;

type Props = {
  controller: ReturnType<typeof createMita>;
  locale: "vi" | "en";
  phase: TimeOfDay;
  newYear: boolean;
  tet: boolean;
  christmas: boolean;
  lite: boolean;
  showRoom: () => void;
};
export function MitaPanel({
  controller,
  locale,
  phase,
  newYear,
  tet,
  christmas,
  lite,
  showRoom,
}: Props) {
  const vi = locale === "vi";
  const t = (vn: string, en: string) => (vi ? vn : en);
  const [settings, setSettings] = useState(preferences);
  const [status, setStatus] = useState(controller.status);
  const [panel, setPanel] = useState<"settings" | "actions" | null>(null);
  const [line, setLine] = useState("");
  const root = useRef<HTMLDivElement>(null),
    chat = useRef({ context: "", index: 0 });
  const sleep =
    settings.outfit === "auto"
      ? phase === "night"
      : settings.outfit === "sleep";
  useEffect(() => {
    return controller.subscribe(() => {
      setPanel("actions");
      setLine("");
      controller.interact(true);
    }, setStatus);
  }, [controller]);
  useEffect(() => {
    controller.configure(settings, phase === "night", lite);
    try {
      localStorage.setItem(storageKey, JSON.stringify(settings));
    } catch {}
  }, [settings, phase, controller, lite]);
  useEffect(() => {
    if (!settings.visible || status !== "error") return;
    const retry = () => controller.configure(settings, phase === "night", lite);
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [controller, settings, phase, status, lite]);
  useEffect(() => {
    if (!panel) return;
    function close() {
      setPanel(null);
      controller.interact(false);
    }
    function outside(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) close();
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    document.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("keydown", key);
    };
  }, [controller, panel]);
  function toggle(next: typeof panel) {
    setPanel(next);
    setLine("");
    controller.interact(next === "actions");
    if (next === "actions" || (next === "settings" && controller.atDesk))
      showRoom();
  }
  function run(action: MitaAction) {
    if (action === "chat") {
      const context = [phase, tet, newYear, christmas].join("/");
      if (context !== chat.current.context)
        chat.current = { context, index: 0 };
      const all = [
        ...(tet ? lines.tet : []),
        ...(newYear ? [lines.newYear] : []),
        ...(christmas ? [lines.christmas] : []),
        ...lines[phase],
      ];
      const reply = all[chat.current.index++ % all.length];
      setLine(reply[vi ? 0 : 1]);
    } else if (action === "change") {
      setSettings({ ...settings, outfit: sleep ? "day" : "sleep" });
      setLine(
        sleep
          ? t("Sẵn sàng cho ngày mới!", "Ready for the day!")
          : t("Pijama ấm quá!", "So cozy in these pajamas!"),
      );
    } else if (action === "wave")
      setLine(t("Chào cậu! Tớ là Mita ♡", "Hi there! I’m Mita ♡"));
    else {
      controller.interact(false);
      if (controller.atDesk) showRoom();
      setLine(
        action === "rest"
          ? t(
              "Tớ ra ngồi trên giường một lát nhé.",
              "I’ll sit on the bed for a bit.",
            )
          : t("Tớ đến ngay!", "On my way!"),
      );
    }
    if (action !== "rest" && action !== "come") controller.interact(true);
    controller.action(action);
  }
  function options<K extends keyof MitaSettings>(
    title: string,
    key: K,
    items: [MitaSettings[K], string][],
  ) {
    return (
      <div className={styles.row} role="group" aria-label={title}>
        <span>{title}</span>
        <div>
          {items.map(([value, label]) => (
            <button
              key={String(value)}
              aria-pressed={settings[key] === value}
              onClick={() => setSettings({ ...settings, [key]: value })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    );
  }
  const configuring = panel === "settings";
  return (
    <div ref={root} className={styles.wrapper}>
      <button
        className={styles.trigger}
        aria-expanded={!!panel}
        onClick={() => toggle(panel ? null : "settings")}
      >
        <Heart size={14} fill="currentColor" /> Mita
      </button>
      {panel && (
        <section aria-label="Mita" className={styles.card}>
          <header>
            <MitaHairpins /> Mita
            <button
              aria-label={
                configuring
                  ? t("Tương tác", "Interact")
                  : t("Tùy chỉnh", "Settings")
              }
              disabled={
                configuring && (!settings.visible || status !== "ready")
              }
              onClick={() => toggle(configuring ? "actions" : "settings")}
            >
              {configuring ? (
                <MessageCircle size={17} />
              ) : (
                <Settings2 size={18} />
              )}
            </button>
            <button
              aria-label={t("Đóng", "Close")}
              onClick={() => toggle(null)}
            >
              <X size={18} />
            </button>
          </header>
          {configuring ? (
            <>
              {options(t("Hiển thị", "Visibility"), "visible", [
                [true, t("Bật", "On")],
                [false, t("Tắt", "Off")],
              ])}
              {options(t("Kiểu dáng", "Style"), "form", [
                ["mita", t("Thường", "Classic")],
                ["long", t("Tóc dài", "Long hair")],
                ["chibi", "Chibi"],
              ])}
              {options(t("Hoạt động", "Activity"), "roam", [
                [true, t("Tự do", "Roam")],
                [false, t("Đứng yên", "Stay")],
              ])}
              {options(t("Trang phục", "Outfit"), "outfit", [
                ["auto", t("Tự động", "Auto")],
                ["day", t("Mặc định", "Classic")],
                ["sleep", t("Đồ ngủ", "Pajamas")],
              ])}
              <p>
                {settings.outfit === "auto"
                  ? t(
                      "Tự thay đồ ngủ khi phòng chuyển sang tối.",
                      "Switches to pajamas at night.",
                    )
                  : t(
                      "Đã chọn trang phục thủ công.",
                      "Manual outfit selected.",
                    )}
              </p>
              {settings.visible && status === "ready" && (
                <button
                  className={styles.primary}
                  onClick={() => toggle("actions")}
                >
                  <MessageCircle size={16} />
                  {t("Tương tác với Mita", "Interact with Mita")}
                </button>
              )}
              <a
                href="/models/mita/credits.txt"
                target="_blank"
                rel="noreferrer"
              >
                JokeTea · CC BY 4.0 · {t("Bản chỉnh sửa", "Adapted model")}
              </a>
            </>
          ) : (
            <>
              <div className={styles.bubble} aria-live="polite">
                {line || t("Cậu gọi tớ à?", "Did you call me?")}
              </div>
              <div className={styles.actions}>
                {actions.map(([id, Icon, vn, en]) => (
                  <button
                    key={id}
                    disabled={status !== "ready"}
                    onClick={() => run(id)}
                  >
                    <Icon size={16} />
                    {t(vn, en)}
                  </button>
                ))}
              </div>
            </>
          )}
          {settings.visible && status === "loading" && (
            <p role="status">{t("Đang tải Mita…", "Loading Mita…")}</p>
          )}
          {settings.visible && status === "error" && (
            <button
              className={styles.primary}
              onClick={() => controller.configure(settings, phase === "night", lite)}
            >
              {t("Lỗi tải Mita · Thử lại", "Load failed · Retry")}
            </button>
          )}
        </section>
      )}
    </div>
  );
}
