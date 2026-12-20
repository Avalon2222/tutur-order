import type { Strings } from "@/lib/i18n";
import type { Lang } from "@/lib/types";
import { Logo } from "./icons";

export function Header({ t, lang, ai, onLang }: { t: Strings; lang: Lang; ai: boolean | null; onLang: (lang: Lang) => void }) {
  return (
    <header className="header">
      <a className="brand" href="#top" aria-label="Tutur">
        <Logo />
        <span className="brand-name">Tutur</span>
        <span className="brand-for">for {t.bizName}</span>
      </a>
      <nav className="nav" aria-label="Menu">
        <a href="#demo">{t.navDemo}</a>
        <a href="#board">{t.navBoard}</a>
        <a href="#how">{t.navHow}</a>
        <a href="#why">{t.navWhy}</a>
      </nav>
      <div className="header-right">
        <span className={`mode ${ai === null ? "mode-wait" : ai ? "mode-ai" : "mode-quick"}`} title={ai ? t.modeAi : t.modeQuick}>
          <i aria-hidden="true" />
          <span>{ai === null ? t.modeChecking : ai ? t.modeAi : t.modeQuick}</span>
        </span>
        <div className="lang" role="group" aria-label="Language">
          <button type="button" aria-pressed={lang === "en"} onClick={() => onLang("en")}>
            ENG
          </button>
          <span aria-hidden="true">|</span>
          <button type="button" aria-pressed={lang === "id"} onClick={() => onLang("id")}>
            ID
          </button>
        </div>
      </div>
    </header>
  );
}
