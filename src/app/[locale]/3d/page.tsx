import { setRequestLocale } from "next-intl/server";
import { WorkspaceScene } from "@/components/three/WorkspaceScene";
import { CONTACT_INFO, PROJECTS, SKILLS } from "@/data/portfolio";

export default async function ThreeDWorkspacePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const lang = locale === "vi" ? "vi" : "en";

  return (
    <>
      <section className="sr-only" aria-label="Developer Portfolio Summary">
        <h1>
          {lang === "vi"
            ? "Ikkun - workspace — Nguyễn Hữu Minh Quân"
            : "Ikkun - workspace — Nguyen Huu Minh Quan"}
        </h1>
        <p>
          {lang === "vi"
            ? "Sinh viên Công nghệ Thông tin (HCMUE), lập trình viên Full-Stack Web & Game Developer. Khám phá góc máy 3D Ikkun - workspace, chơi mini-game và nghe nhạc trực tiếp."
            : "IT student at HCMUE, Full-Stack Web & Game Developer. Explore the interactive 3D Ikkun - workspace, playable mini-games, and music laptop."}
        </p>
        <p>
          {CONTACT_INFO.name} · {CONTACT_INFO.email} · {CONTACT_INFO.github}
        </p>
        <ul>
          {SKILLS.map((s) => (
            <li key={s.name}>{s.name}</li>
          ))}
        </ul>
        <ul data-nosnippet="">
          {PROJECTS.map((p) => (
            <li key={p.slug}>
              {p.title}: {p.overview[lang]}
            </li>
          ))}
        </ul>
      </section>
      <WorkspaceScene />
    </>
  );
}
