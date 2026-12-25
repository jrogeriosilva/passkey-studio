import { appPath } from '../../../navigation';
import type { Translations } from '../data/content';
export function EducationalContent({ T }: {
    T: Translations;
}) {
    return <>
  <div className="facts">
    <div className="fact"><b>{T.fact1t}</b><p>{T.fact1p}</p></div>
    <div className="fact"><b>{T.fact2t}</b><p>{T.fact2p}</p></div>
    <div className="fact"><b>{T.fact3t}</b><p>{T.fact3p}</p></div>
  </div>
  <section className="cta" aria-labelledby="ctaTitle">
    <h2 id="ctaTitle">{T.ctaTitle}</h2>
    <p className="cta-lede">{T.ctaLede}</p>
    <div className="cta-grid">
      <div className="cta-card">
        <p>{T.ctaLabP}</p>
        <a className="btn primary" href={appPath('/fido2-lab/')}>
          <span>{T.ctaLabBtn}</span>
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8h9"/><path d="M8.5 4.5 12 8l-3.5 3.5"/></svg>
        </a>
      </div>
      <div className="cta-card">
        <p>{T.ctaDecP}</p>
        <a className="btn" href={appPath('/webauthn-decoder/')}>
          <span>{T.ctaDecBtn}</span>
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8h9"/><path d="M8.5 4.5 12 8l-3.5 3.5"/></svg>
        </a>
      </div>
    </div>
  </section>

  <p className="disclaimer">{T.disclaimer}</p>
  </>;
}
