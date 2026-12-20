import type { Strings } from "@/lib/i18n";
import { STUDIO_URL } from "@/lib/i18n";
import { MicIcon, PlayIcon, SparkIcon } from "./icons";

const HERO_BARS = [0.35, 0.6, 0.9, 0.5, 0.75, 1, 0.55, 0.8, 0.4, 0.7, 0.95, 0.6, 0.45, 0.85, 0.5, 0.3, 0.65, 0.9, 0.5, 0.35, 0.6, 0.8, 0.45, 0.7];

export function Hero({ t, onPlay, onRecord }: { t: Strings; onPlay: () => void; onRecord: () => void }) {
  return (
    <section className="hero" id="top">
      <div className="hero-copy">
        <span className="kicker">
          <SparkIcon size={14} /> {t.kicker}
        </span>
        <h1>
          {t.heroTitle1}
          <br />
          <span className="grad">{t.heroTitle2}</span>
        </h1>
        <p className="lead">{t.heroLead}</p>
        <div className="hero-cta">
          <button type="button" className="btn btn-primary" onClick={onPlay}>
            <PlayIcon /> {t.heroPlay}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onRecord}>
            <MicIcon size={18} /> {t.heroRecord}
          </button>
        </div>
        <ul className="hero-stats">
          <li>
            <b>3</b> {t.statLang}
          </li>
          <li>
            <b>✓</b> {t.statCorrect}
          </li>
          <li>
            <b>Rp</b> {t.statPrice}
          </li>
        </ul>
      </div>
      <div className="hero-visual" aria-hidden="true">
        <div className="hv-card hv-before">
          <span className="hv-label">{t.heroBefore}</span>
          <div className="hv-bubble">
            <span className="hv-play">
              <PlayIcon />
            </span>
            <span className="hv-wave">
              {HERO_BARS.map((h, i) => (
                <i key={i} style={{ height: `${Math.round(h * 100)}%`, animationDelay: `${i * 70}ms` }} />
              ))}
            </span>
            <span className="hv-time">0:37</span>
          </div>
          <p>{t.heroBeforeText}</p>
        </div>
        <div className="hv-arrow">
          <span>Tutur</span>
        </div>
        <div className="hv-card hv-after">
          <span className="hv-label">{t.heroAfter}</span>
          <div className="hv-receipt">
            <div className="hv-row">
              <span>Bawang merah</span>
              <span>½ kg</span>
              <b>21.000</b>
            </div>
            <div className="hv-row hv-fix">
              <span>Cabai rawit</span>
              <span>
                <s>¼ kg</s> 1 ons
              </span>
              <b>6.400</b>
            </div>
            <div className="hv-row">
              <span>Ayam utuh</span>
              <span>1 ekor</span>
              <b>48.000</b>
            </div>
            <div className="hv-row hv-note">
              <span>↳ dipotong 12</span>
            </div>
            <div className="hv-row">
              <span>Tempe</span>
              <span>2 papan</span>
              <b>12.000</b>
            </div>
            <div className="hv-row hv-more">
              <span>+ 3</span>
            </div>
            <div className="hv-total">
              <span>Total</span>
              <b>Rp 135.900</b>
            </div>
          </div>
          <p>{t.heroAfterText}</p>
        </div>
      </div>
    </section>
  );
}

export function How({ t }: { t: Strings }) {
  const steps = [
    { n: "01", title: t.how1Title, text: t.how1Text, tag: "Whisper large-v3" },
    { n: "02", title: t.how2Title, text: t.how2Text, tag: "LLM · JSON schema" },
    { n: "03", title: t.how3Title, text: t.how3Text, tag: "Price list · rules" },
  ];
  return (
    <section className="section" id="how">
      <div className="section-head">
        <h2>{t.howTitle}</h2>
        <p>{t.howLead}</p>
      </div>
      <ol className="how">
        {steps.map((step) => (
          <li key={step.n} className="how-step">
            <span className="how-n">{step.n}</span>
            <h3>{step.title}</h3>
            <p>{step.text}</p>
            <span className="how-tag">{step.tag}</span>
          </li>
        ))}
      </ol>
      <p className="how-safe">{t.howSafe}</p>
    </section>
  );
}

export function Why({ t }: { t: Strings }) {
  const cards = [
    { title: t.why1Title, text: t.why1Text, icon: "🎙️" },
    { title: t.why2Title, text: t.why2Text, icon: "🧾" },
    { title: t.why3Title, text: t.why3Text, icon: "🛒" },
  ];
  return (
    <section className="section" id="why">
      <div className="section-head">
        <h2>{t.whyTitle}</h2>
      </div>
      <div className="why">
        {cards.map((card) => (
          <article key={card.title} className="why-card">
            <span className="why-icon" aria-hidden="true">
              {card.icon}
            </span>
            <h3>{card.title}</h3>
            <p>{card.text}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function Cta({ t }: { t: Strings }) {
  return (
    <section className="cta">
      <div>
        <h2>{t.ctaTitle}</h2>
        <p>{t.ctaText}</p>
      </div>
      <a className="btn btn-primary" href={STUDIO_URL} target="_blank" rel="noopener">
        {t.ctaButton} →
      </a>
    </section>
  );
}

export function Footer({ t }: { t: Strings }) {
  return (
    <footer className="footer">
      <p>{t.footer}</p>
      <p>{t.footerAudio}</p>
      <p>
        © 2026 · Tutur · <a href={STUDIO_URL}>ADFA STONES</a> · <a href="https://github.com/Avalon2222/tutur-order">GitHub</a>
      </p>
    </footer>
  );
}
