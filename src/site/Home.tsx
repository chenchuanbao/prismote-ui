import React, { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import {
  Badge,
  Button,
  FxRuntime,
  Slider,
  Switch,
  Tabs,
  TAU,
  getSprite,
  lerp,
  prefersReducedMotion,
  seeded,
  toast,
  useFx,
} from '../lib';
import { CATALOG, Lang } from './catalog';

/* -------------------------------------------------------------------------- */
/* Hero backdrop — restrained prism dust field                                */
/* -------------------------------------------------------------------------- */

interface Mote {
  x: number;
  y: number;
  z: number;
  size: number;
  speed: number;
  drift: number;
  phase: number;
  color: string;
}

const MOTE_COLORS = ['#3ee6ff', '#8b7bff', '#ff7ac8', '#9fefff', '#ffffff'];
const LIGHT_MOTE_COLORS = ['#0284c7', '#6366f1', '#db2777', '#38bdf8', '#0f172a'];

function HeroBackdrop({ reduced, children }: { reduced: boolean; children: ReactNode }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef<'dark' | 'light'>('dark');
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;
  const pointerRef = useRef({ x: 0, y: 0, tx: 0, ty: 0 });

  const motes = useMemo<Mote[]>(() => {
    const rng = seeded(20261230);
    return Array.from({ length: 92 }, (_, i) => ({
      x: rng(),
      y: rng(),
      z: 0.25 + rng() * 0.75,
      size: 0.8 + rng() * 1.5,
      speed: 0.45 + rng() * 1.25,
      drift: 3 + rng() * 8,
      phase: rng() * TAU,
      color: MOTE_COLORS[i % MOTE_COLORS.length],
    }));
  }, []);

  useEffect(() => {
    const el = document.documentElement;
    const sync = () => {
      themeRef.current = el.dataset.puiTheme === 'light' ? 'light' : 'dark';
    };
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(el, { attributes: true, attributeFilter: ['data-pui-theme'] });
    return () => obs.disconnect();
  }, []);

  useFx(canvasRef, (rt: FxRuntime, dt: number, tRaw: number) => {
    const ctx = rt.ctx;
    const w = rt.w;
    const h = rt.h;
    if (w < 2 || h < 2) return;

    const light = themeRef.current === 'light';
    const time = reducedRef.current ? 2.4 : tRaw;
    const ptr = pointerRef.current;
    const follow = 1 - Math.exp(-dt * 4.5);
    ptr.x = lerp(ptr.x, reducedRef.current ? 0 : ptr.tx, follow);
    ptr.y = lerp(ptr.y, reducedRef.current ? 0 : ptr.ty, follow);

    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = light ? 'source-over' : 'lighter';

    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      const sx = (((m.x * w + time * m.drift * m.z + ptr.x * 20 * m.z) % w) + w) % w;
      const sy = (((m.y * h + Math.sin(time * 0.22 * m.speed + m.phase) * 12 + ptr.y * 14 * m.z) % h) + h) % h;
      const twinkle = 0.55 + 0.45 * Math.sin(time * m.speed + m.phase);
      const sz = m.size * (light ? 6.5 : 8.5 + 5.5 * m.z) * (0.7 + 0.3 * twinkle);
      const color = light ? LIGHT_MOTE_COLORS[i % LIGHT_MOTE_COLORS.length] : m.color;
      ctx.globalAlpha = (light ? 0.16 : 0.28) * m.z * twinkle;
      ctx.drawImage(getSprite(color, 'dust'), sx - sz / 2, sy - sz / 2, sz, sz);
    }

    // Soft drifting luminous threads add depth without competing with the UI.
    ctx.globalAlpha = 1;
    const threadCount = 3;
    for (let k = 0; k < threadCount; k++) {
      const y0 = h * (0.24 + k * 0.22) + Math.sin(time * 0.25 + k * 1.7) * 16;
      const grad = ctx.createLinearGradient(w * 0.35, y0, w, y0 - h * 0.18);
      const rgb = light ? '2, 132, 199' : k % 2 ? '139, 123, 255' : '62, 230, 255';
      grad.addColorStop(0, `rgba(${rgb}, 0)`);
      grad.addColorStop(0.45, `rgba(${rgb}, ${light ? 0.09 : 0.13})`);
      grad.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(w * 0.34, y0);
      ctx.bezierCurveTo(w * 0.56, y0 - 46, w * 0.74, y0 + 34, w, y0 - 20);
      ctx.stroke();
    }
  });

  return (
    <section
      className="pui-hero"
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        pointerRef.current.tx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerRef.current.ty = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      }}
      onPointerLeave={() => {
        pointerRef.current.tx = 0;
        pointerRef.current.ty = 0;
      }}
    >
      <canvas ref={canvasRef} className="pui-hero-canvas" aria-hidden="true" />
      {children}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Hero live playground                                                       */
/* -------------------------------------------------------------------------- */

function HeroPlayground({ lang }: { lang: Lang }) {
  const zh = lang === 'zh';
  return (
    <div className="pui-showcase" aria-label={zh ? '组件实时演示' : 'Live component playground'}>
      <div className="pui-showcase-glow" aria-hidden="true" />

      <div className="pui-showcase-window">
        <div className="pui-showcase-bar">
          <span className="pui-showcase-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span className="pui-showcase-title">Prismote Playground</span>
          <span className="pui-showcase-live">
            <i />
            LIVE
          </span>
        </div>

        <div className="pui-showcase-body">
          <div className="pui-showcase-tile pui-showcase-hero-tile">
            <div className="pui-showcase-tile-head">
              <span className="pui-showcase-kicker">MAGNETIC BUTTON</span>
              <Badge tone="emerald" pulse>
                60 FPS
              </Badge>
            </div>
            <div className="pui-showcase-actions">
              <Button
                tone="sky"
                size="lg"
                onClick={() =>
                  toast({
                    tone: 'success',
                    title: zh ? '粒子组件已就绪' : 'Particle components ready',
                    message: zh ? '23 个组件 · 0 动画依赖' : '23 components · 0 animation deps',
                  })
                }
              >
                {zh ? '生成粒子界面' : 'Generate interface'}
              </Button>
              <span className="pui-showcase-note">Canvas 2D · 0 deps</span>
            </div>
          </div>

          <div className="pui-showcase-tile pui-showcase-tabs-tile">
            <Tabs
              items={[
                { value: 'overview', label: zh ? '概览' : 'Overview' },
                { value: 'engine', label: zh ? '引擎' : 'Engine', badge: '01' },
                { value: 'tokens', label: 'Token' },
              ]}
              defaultValue="overview"
            />
          </div>

          <div className="pui-showcase-row">
            <div className="pui-showcase-tile pui-showcase-control">
              <span className="pui-showcase-kicker">PARTICLE SLIDER</span>
              <Slider
                label={zh ? '粒子密度' : 'Particle density'}
                unit="%"
                min={0}
                max={100}
                defaultValue={68}
              />
            </div>
            <div className="pui-showcase-tile pui-showcase-control">
              <span className="pui-showcase-kicker">LIVE SWITCH</span>
              <Switch
                label={zh ? '实时模拟' : 'Live field'}
                description="60 fps Canvas 2D"
                defaultChecked
              />
            </div>
          </div>
        </div>

        <div className="pui-showcase-code">
          <span>import</span> {'{ Button, Tabs }'} <span>from</span> 'prismote-ui'
        </div>
      </div>

      <span className="pui-showcase-chip pui-showcase-chip-a">Canvas 2D</span>
      <span className="pui-showcase-chip pui-showcase-chip-b">23 components</span>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Catalog categories                                                         */
/* -------------------------------------------------------------------------- */

const CATS = [
  { id: 'all', zh: '全部', en: 'All' },
  { id: 'action', zh: '基础操作', en: 'Actions' },
  { id: 'form', zh: '表单输入', en: 'Forms' },
  { id: 'overlay', zh: '弹层导航', en: 'Overlays' },
  { id: 'feedback', zh: '容器与反馈', en: 'Feedback' },
  { id: 'theme', zh: '主题', en: 'Theme' },
] as const;

type CatId = (typeof CATS)[number]['id'];
type CatKey = Exclude<CatId, 'all'>;

const CAT_MAP: Record<string, CatKey> = {
  button: 'action',
  'action-button': 'action',
  tabs: 'action',
  badge: 'action',
  'slide-to-confirm': 'action',
  slider: 'form',
  switch: 'form',
  checkbox: 'form',
  select: 'form',
  'button-group': 'form',
  search: 'form',
  input: 'form',
  'date-reel': 'form',
  'dropdown-menu': 'overlay',
  popover: 'overlay',
  menu: 'overlay',
  dialog: 'overlay',
  accordion: 'overlay',
  card: 'feedback',
  dock: 'feedback',
  toast: 'feedback',
  'theme-toggle': 'theme',
  sweep: 'theme',
};

const catOf = (slug: string): CatKey => CAT_MAP[slug] ?? 'action';

/* -------------------------------------------------------------------------- */
/* Home page                                                                  */
/* -------------------------------------------------------------------------- */

export function HomePage({ lang, navigate }: { lang: Lang; navigate: (slug: string) => void }) {
  const [filter, setFilter] = useState<CatId>('all');
  const [reduced] = useState<boolean>(() => prefersReducedMotion());

  const list = useMemo(
    () => (filter === 'all' ? CATALOG : CATALOG.filter((c) => catOf(c.slug) === filter)),
    [filter],
  );

  const countOf = (id: CatId) =>
    id === 'all' ? CATALOG.length : CATALOG.filter((c) => catOf(c.slug) === id).length;

  return (
    <div className="pui-home">
      <HeroBackdrop reduced={reduced}>
        <div className="pui-hero-inner">
          <div className="pui-hero-grid">
            <div className="pui-hero-copy">
              <div className="pui-pill">
                <span className="pui-pill-dot" />
                PRISMOTE UI · REACT
                <i>v1.0</i>
              </div>
              <h1>
                {lang === 'zh' ? (
                  <>
                    <span>原生 Canvas 粒子</span>
                    <br />
                    <em>重塑 React 交互</em>
                  </>
                ) : (
                  <>
                    <span>Native Canvas particles</span>
                    <br />
                    <em>built for React.</em>
                  </>
                )}
              </h1>
              <p>
                {lang === 'zh'
                  ? `${CATALOG.length} 个由原生 Canvas 2D 粒子驱动的 React 组件：磁吸按钮、流动滑块、DOM 采样浮层与全屏扫光。零动画依赖，每个细节都按 60fps 实时合成。`
                  : `${CATALOG.length} React components powered by native Canvas 2D particles — magnetic buttons, flowing sliders, DOM-sampled overlays and full-screen sweeps. Zero animation dependencies, rendered live at 60fps.`}
              </p>
              <div className="pui-hero-cta">
                <button type="button" className="pui-cta-primary" onClick={() => navigate(CATALOG[0].slug)}>
                  {lang === 'zh' ? '浏览全部组件' : 'Explore components'}
                  <ArrowRight size={17} />
                </button>
                <a
                  className="pui-cta-ghost"
                  href="https://github.com/chenchuanbao/prismote-ui"
                  target="_blank"
                  rel="noreferrer"
                >
                  GitHub · MIT
                  <ArrowUpRight size={16} />
                </a>
              </div>
              <div className="pui-hero-stats">
                <div className="pui-hero-stat">
                  <strong>{CATALOG.length}</strong>
                  <span>{lang === 'zh' ? '粒子组件' : 'Components'}</span>
                </div>
                <div className="pui-hero-stat">
                  <strong>0</strong>
                  <span>{lang === 'zh' ? '动画依赖' : 'Anim deps'}</span>
                </div>
                <div className="pui-hero-stat">
                  <strong>60</strong>
                  <span>FPS Canvas 2D</span>
                </div>
                <div className="pui-hero-stat">
                  <strong>MIT</strong>
                  <span>{lang === 'zh' ? '开源协议' : 'License'}</span>
                </div>
              </div>
            </div>

            <HeroPlayground lang={lang} />
          </div>
        </div>
      </HeroBackdrop>

      <div className="pui-ticker" aria-hidden="true">
        <div className="pui-ticker-track">
          {[...CATALOG, ...CATALOG].map((c, i) => (
            <span key={`${c.slug}-${i}`} className="pui-ticker-item">
              <b>✦</b>
              {c.name}
            </span>
          ))}
        </div>
      </div>

      <section id="components" className="pui-catalog">
        <div className="pui-catalog-head">
          <div>
            <div className="pui-comp-kicker">COMPONENT LIBRARY</div>
            <h2>{lang === 'zh' ? '组件目录' : 'Component catalog'}</h2>
          </div>
          <div className="pui-filters" role="tablist">
            {CATS.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={filter === cat.id}
                className={`pui-filter${filter === cat.id ? ' is-active' : ''}`}
                onClick={() => setFilter(cat.id)}
              >
                {lang === 'zh' ? cat.zh : cat.en}
                <i>{countOf(cat.id)}</i>
              </button>
            ))}
          </div>
        </div>
        <div className="pui-cards" key={filter}>
          {list.map((c, i) => {
            const idx = CATALOG.indexOf(c);
            return (
              <button
                key={c.slug}
                type="button"
                className="pui-card"
                data-cat={catOf(c.slug)}
                style={{ '--i': i } as CSSProperties}
                onClick={() => navigate(c.slug)}
                onPointerMove={(e) => {
                  const el = e.currentTarget;
                  const r = el.getBoundingClientRect();
                  el.style.setProperty('--mx', `${e.clientX - r.left}px`);
                  el.style.setProperty('--my', `${e.clientY - r.top}px`);
                }}
              >
                <div className="pui-card-top">
                  <span className="pui-card-idx">{String(idx + 1).padStart(2, '0')}</span>
                  <span className="pui-card-arrow">
                    <ArrowUpRight size={15} />
                  </span>
                </div>
                <strong>
                  {c.name} <span className="pui-card-zh">/ {c.zh}</span>
                </strong>
                <p>{lang === 'zh' ? c.tagZh : c.tagEn}</p>
              </button>
            );
          })}
        </div>
      </section>

      <footer className="pui-footer">
        <div className="pui-footer-brand">
          <span className="pui-brand-mark">
            <span />
          </span>
          <div>
            <strong>Prismote UI</strong>
            <span>Canvas 2D particle engine for React</span>
          </div>
        </div>
        <div className="pui-footer-meta">
          {lang === 'zh'
            ? `${CATALOG.length} 个组件 · 0 动画依赖 · TypeScript`
            : `${CATALOG.length} components · 0 animation deps · TypeScript`}
        </div>
      </footer>
    </div>
  );
}