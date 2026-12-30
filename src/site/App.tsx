import React, { useEffect, useState } from 'react';
import {
  ThemeSweepOverlay,
  ThemeToggle,
  ToastContainer,
  readTheme,
  commitTheme,
} from '../lib';
import { CATALOG, CatalogEntry, Lang, SITE_EXTRAS } from './catalog';
import { HomePage } from './Home';

function currentSlug(): string {
  const h = window.location.hash.replace(/^#\/?/, '');
  if (h.startsWith('ui/')) return h.slice(3);
  return '';
}

function navigate(slug: string) {
  window.location.hash = slug ? `#/ui/${slug}` : '#/';
}

function TopBar({ lang, setLang }: { lang: Lang; setLang: (l: Lang) => void }) {
  const slug = currentSlug();
  return (
    <header className="pui-topbar">
      <div className="pui-topbar-inner">
        <div className="pui-brand" onClick={() => navigate('')}>
          <span className="pui-brand-mark">
            <span />
          </span>
          Prismote UI
          <span className="pui-brand-tag">React</span>
        </div>
        <nav className="pui-topnav">
          <a className={slug === '' ? 'is-active' : ''} onClick={() => navigate('')}>
            {lang === 'zh' ? '首页' : 'Home'}
          </a>
          <a
            className={slug !== '' ? 'is-active' : ''}
            onClick={() => navigate(CATALOG[0].slug)}
          >
            {lang === 'zh' ? `组件库 · ${CATALOG.length}` : `Components · ${CATALOG.length}`}
          </a>
        </nav>
        <div className="pui-topbar-spacer" />
        <div className="pui-lang">
          <button className={lang === 'zh' ? 'is-active' : ''} onClick={() => setLang('zh')}>
            中文
          </button>
          <button className={lang === 'en' ? 'is-active' : ''} onClick={() => setLang('en')}>
            EN
          </button>
        </div>
        <ThemeToggle />
      </div>
    </header>
  );
}

function ComponentPage({ entry, index, lang }: { entry: CatalogEntry; index: number; lang: Lang }) {
  const Demo = entry.Demo;
  const prev = CATALOG[index - 1];
  const next = CATALOG[index + 1];
  const total = CATALOG.length;
  return (
    <div className="pui-shell">
      <div className="pui-frame-top">
        <div className="pui-crumb">
          <span>UI</span>
          <span>/</span>
          <b>{entry.name}</b>
        </div>
        <div className="pui-hint" style={{ textAlign: 'right' }}>
          {lang === 'zh' ? '每个预览都运行真实组件实现' : 'Every preview runs the real component implementation'}
        </div>
      </div>
      <div className="pui-grid">
        <aside className="pui-sidebar-left">
          <div className="pui-side-title">{lang === 'zh' ? `组件 · ${CATALOG.length}` : `Components · ${CATALOG.length}`}</div>
          <div className="pui-navlist">
            {CATALOG.map((c, i) => (
              <button
                key={c.slug}
                type="button"
                className={`pui-navitem${c.slug === entry.slug ? ' is-active' : ''}`}
                onClick={() => navigate(c.slug)}
              >
                <span className="pui-navitem-idx">{String(i + 1).padStart(2, '0')}</span>
                <span className="pui-navitem-name">{c.name}</span>
              </button>
            ))}
          </div>
        </aside>

        <article className="pui-article">
          <header className="pui-comp-head">
            <div className="pui-comp-kicker">
              COMPONENT {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')} ·{' '}
              {lang === 'zh' ? entry.tagZh : entry.tagEn}
            </div>
            <h1 className="pui-comp-title">
              {entry.name} <span className="pui-comp-zh">/ {entry.zh}</span>
            </h1>
            <p className="pui-comp-lead">{lang === 'zh' ? entry.descZh : entry.descEn}</p>
          </header>

          <section id="preview" className="pui-stage">
            <span className="pui-stage-caption">LIVE PREVIEW</span>
            <Demo lang={lang} />
          </section>

          <section>
            <h2 className="pui-section-title">{lang === 'zh' ? '用法' : 'Usage'}</h2>
            <pre className="pui-code">{entry.code}</pre>
          </section>

          <section>
            <h2 className="pui-section-title">Props</h2>
            <table className="pui-props">
              <thead>
                <tr>
                  <th>{lang === 'zh' ? '属性' : 'Prop'}</th>
                  <th>{lang === 'zh' ? '类型' : 'Type'}</th>
                  <th>{lang === 'zh' ? '默认' : 'Default'}</th>
                  <th>{lang === 'zh' ? '说明' : 'Description'}</th>
                </tr>
              </thead>
              <tbody>
                {entry.props.map((row) => (
                  <tr key={row.name}>
                    <td>
                      <code>{row.name}</code>
                    </td>
                    <td className="pui-prop-type">{row.type}</td>
                    <td className="pui-prop-type">{row.def}</td>
                    <td>{lang === 'zh' ? row.zh : row.en}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <div className="pui-pager">
            <a className={prev ? '' : 'is-empty'} onClick={() => prev && navigate(prev.slug)}>
              <span>← {lang === 'zh' ? '上一个' : 'Previous'}</span>
              <strong>{prev ? prev.name : '—'}</strong>
            </a>
            <a className={`is-next${next ? '' : ' is-empty'}`} onClick={() => next && navigate(next.slug)}>
              <span>{lang === 'zh' ? '下一个' : 'Next'} →</span>
              <strong>{next ? next.name : '—'}</strong>
            </a>
          </div>
        </article>

        <aside className="pui-sidebar-right">
          <div>
            <div className="pui-side-title" style={{ marginBottom: 8 }}>
              {lang === 'zh' ? '本页' : 'On this page'}
            </div>
            <a className="pui-aside-link" href="#preview">
              {lang === 'zh' ? '实时预览' : 'Live preview'}
            </a>
            <a className="pui-aside-link" onClick={() => window.scrollTo({ top: 99999, behavior: 'smooth' })}>
              Props
            </a>
          </div>
          <div>
            <div className="pui-side-title" style={{ marginBottom: 8 }}>
              {lang === 'zh' ? '其他组件' : 'More components'}
            </div>
            {CATALOG.filter((_, i) => i !== index)
              .slice(0, 4)
              .map((c) => (
                <button key={c.slug} type="button" className="pui-aside-link" onClick={() => navigate(c.slug)}>
                  {c.name}
                </button>
              ))}
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function App() {
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = window.localStorage.getItem('pui-docs-lang');
    return saved === 'en' ? 'en' : 'zh';
  });
  const [slug, setSlug] = useState<string>(() => currentSlug());

  const setLang = (l: Lang) => {
    setLangState(l);
    window.localStorage.setItem('pui-docs-lang', l);
  };

  useEffect(() => {
    commitTheme(readTheme());
    const onHash = () => {
      setSlug(currentSlug());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const entry = CATALOG.find((c) => c.slug === slug);
  const index = entry ? CATALOG.indexOf(entry) : -1;
  const ToastHost = SITE_EXTRAS.ToastContainer;

  return (
    <>
      <TopBar lang={lang} setLang={setLang} />
      {entry ? (
        <ComponentPage entry={entry} index={index} lang={lang} />
      ) : (
        <HomePage lang={lang} navigate={navigate} />
      )}
      <ThemeSweepOverlay />
      <ToastHost />
    </>
  );
}