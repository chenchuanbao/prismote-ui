import React, { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import {
  FxRuntime,
  TAU,
  clamp,
  getSprite,
  lerp,
  prefersReducedMotion,
  seeded,
  useFx,
} from '../lib';
import { CATALOG, Lang } from './catalog';

/* -------------------------------------------------------------------------- */
/* Hero particle stage — 3D point sphere + tilted orbital ring + starfield    */
/* -------------------------------------------------------------------------- */

function mixHex(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
  const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
  const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1)}`;
}

function buildRamp(colors: string[], steps: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < steps; i++) {
    const u = (i / (steps - 1)) * (colors.length - 1);
    const idx = Math.min(colors.length - 2, Math.floor(u));
    out.push(mixHex(colors[idx], colors[idx + 1], u - idx));
  }
  return out;
}

const RAMP_STEPS = 14;
const DARK_SPHERE = buildRamp(['#3ee6ff', '#7c6bff', '#ff5ec4'], RAMP_STEPS);
const LIGHT_SPHERE = buildRamp(['#0284c7', '#6366f1', '#c026d3'], RAMP_STEPS);
const DARK_RING = buildRamp(['#6f8cff', '#c084fc', '#ff7ac8'], RAMP_STEPS);
const LIGHT_RING = buildRamp(['#4f46e5', '#a855f7', '#db2777'], RAMP_STEPS);

const PAL_DARK = {
  star: '#cfe6ff',
  starAlpha: 0.6,
  comet: '#9fefff',
  cometRgb: '159,239,255',
  spark: ['#3ee6ff', '#9d8cff', '#ff8ad8', '#ffffff'],
  haloRgb: '62,230,255',
  halo2Rgb: '124,107,255',
  sat: ['#bff6ff', '#ffd1f0', '#c9c0ff'],
  core: '#d7fbff',
  additive: true,
};

const PAL_LIGHT = {
  star: '#334155',
  starAlpha: 0.3,
  comet: '#0284c7',
  cometRgb: '2,132,199',
  spark: ['#0284c7', '#6366f1', '#db2777', '#0ea5e9'],
  haloRgb: '56,189,248',
  halo2Rgb: '129,140,248',
  sat: ['#0369a1', '#be185d', '#4338ca'],
  core: '#38bdf8',
  additive: false,
};

const RING_R = 1.66;
const TILT_X = 0.62;
const TILT_Z = -0.3;
const COS_TX = Math.cos(TILT_X);
const SIN_TX = Math.sin(TILT_X);
const COS_TZ = Math.cos(TILT_Z);
const SIN_TZ = Math.sin(TILT_Z);

/** Rotate a point on the XZ plane into the tilted orbital ring frame. */
function tiltRing(x: number, y: number, z: number): [number, number, number] {
  const y1 = y * COS_TX - z * SIN_TX;
  const z1 = y * SIN_TX + z * COS_TX;
  const x2 = x * COS_TZ - y1 * SIN_TZ;
  const y2 = x * SIN_TZ + y1 * COS_TZ;
  return [x2, y2, z1];
}

interface StarDef {
  x: number;
  y: number;
  z: number;
  size: number;
  phase: number;
  speed: number;
  drift: number;
}

interface OrbPoint {
  x: number;
  y: number;
  z: number;
  phi: number;
  size: number;
  ring: boolean;
  dark: string;
  light: string;
}

interface SparkDef {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
}

interface CometDef {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  len: number;
}

interface SceneState {
  spin: number;
  cometTimer: number;
  comets: CometDef[];
  sparks: SparkDef[];
  nextSpark: number;
}

function HeroStage({ reduced, children }: { reduced: boolean; children: ReactNode }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef<'dark' | 'light'>('dark');
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;

  const pointerRef = useRef({ x: 0, y: 0, tx: 0, ty: 0 });
  const sceneRef = useRef<SceneState>({ spin: 0, cometTimer: 1.2, comets: [], sparks: [], nextSpark: 0 });

  const stars = useMemo<StarDef[]>(() => {
    const rng = seeded(77123);
    return Array.from({ length: 150 }, () => ({
      x: rng(),
      y: rng(),
      z: 0.2 + rng() * 0.8,
      size: 0.55 + rng() * 1.4,
      phase: rng() * TAU,
      speed: 0.5 + rng() * 1.8,
      drift: 4 + rng() * 10,
    }));
  }, []);

  const orbPoints = useMemo<OrbPoint[]>(() => {
    const rng = seeded(20261230);
    const pts: OrbPoint[] = [];
    const bucket = (k: number) => Math.round(clamp(k, 0, 1) * (RAMP_STEPS - 1));
    const N = 520;
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2;
      const rad = Math.sqrt(Math.max(0, 1 - y * y));
      const th = i * 2.399963229728653;
      const shell = 0.93 + rng() * 0.12;
      const k = bucket((y * 0.5 + 0.5) * 0.62 + rng() * 0.38);
      pts.push({
        x: Math.cos(th) * rad * shell,
        y: y * shell,
        z: Math.sin(th) * rad * shell,
        phi: rng() * TAU,
        size: 1.9 + rng() * 1.9,
        ring: false,
        dark: DARK_SPHERE[k],
        light: LIGHT_SPHERE[k],
      });
    }
    for (let i = 0; i < 230; i++) {
      const u = rng() * TAU;
      const v = rng() * TAU;
      const tube = 0.1 * (0.5 + rng() * 0.9);
      const rr = RING_R + tube * Math.cos(v);
      const [tx, ty, tz] = tiltRing(Math.cos(u) * rr, Math.sin(v) * tube, Math.sin(u) * rr);
      const k = bucket(0.3 + rng() * 0.7);
      pts.push({
        x: tx,
        y: ty,
        z: tz,
        phi: rng() * TAU,
        size: 1.3 + rng() * 1.5,
        ring: true,
        dark: DARK_RING[k],
        light: LIGHT_RING[k],
      });
    }
    return pts;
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
    const pal = light ? PAL_LIGHT : PAL_DARK;
    const reducedNow = reducedRef.current;
    const time = reducedNow ? 1.4 : tRaw;
    const ptr = pointerRef.current;
    const scene = sceneRef.current;
    const follow = 1 - Math.exp(-dt * 5.5);
    ptr.x = lerp(ptr.x, reducedNow ? 0 : ptr.tx, follow);
    ptr.y = lerp(ptr.y, reducedNow ? 0 : ptr.ty, follow);

    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = pal.additive ? 'lighter' : 'source-over';
    ctx.lineCap = 'round';

    /* 1 — deep starfield with parallax + twinkle */
    const starSpr = getSprite(pal.star, light ? 'dust' : 'star');
    for (const s of stars) {
      const depth = 0.35 + s.z * 0.65;
      const sx = (((s.x * w + time * s.drift + ptr.x * 26 * depth) % w) + w) % w;
      const sy = (((s.y * h + Math.sin(time * 0.12 + s.phase) * 6 + ptr.y * 18 * depth) % h) + h) % h;
      const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * s.speed + s.phase));
      const sz = light ? s.size * (4 + 5 * tw) : s.size * (7 + 9 * tw);
      ctx.globalAlpha = pal.starAlpha * tw * depth;
      ctx.drawImage(starSpr, sx - sz / 2, sy - sz / 2, sz, sz);
    }
    ctx.globalAlpha = 1;

    /* 2 — 3D particle orb + orbital ring */
    const wide = w >= 980;
    const cx = wide ? w * 0.73 : w * 0.5;
    const cy = wide ? h * 0.5 : h * 0.34;
    const R = wide ? Math.min(w * 0.2, h * 0.36) : Math.min(w * 0.32, h * 0.27);

    const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 2.4);
    halo.addColorStop(0, `rgba(${pal.haloRgb}, ${light ? 0.14 : 0.2})`);
    halo.addColorStop(0.42, `rgba(${pal.halo2Rgb}, ${light ? 0.08 : 0.12})`);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalCompositeOperation = light ? 'source-over' : 'lighter';
    ctx.fillStyle = halo;
    ctx.fillRect(cx - R * 2.5, cy - R * 2.5, R * 5, R * 5);

    if (!reducedNow) scene.spin += dt * (0.22 + ptr.x * 0.55);
    const rotY = scene.spin + 0.6;
    const rotX = 0.28 + ptr.y * 0.45 + Math.sin(time * 0.35) * 0.06;
    const cyR = Math.cos(rotY);
    const syR = Math.sin(rotY);
    const cxR = Math.cos(rotX);
    const sxR = Math.sin(rotX);
    const FOV = 3.4;

    const project = (px: number, py: number, pz: number) => {
      const x1 = px * cyR + pz * syR;
      const z1 = -px * syR + pz * cyR;
      const y1 = py * cxR - z1 * sxR;
      const z2 = py * sxR + z1 * cxR;
      const sc = FOV / Math.max(0.9, FOV - z2);
      return { sx: cx + x1 * sc * R, sy: cy + y1 * sc * R, z: z2, sc };
    };

    ctx.globalCompositeOperation = pal.additive ? 'lighter' : 'source-over';
    for (const p of orbPoints) {
      const breath = 1 + Math.sin(time * 1.3 + p.phi) * 0.035;
      const pr = project(p.x * breath, p.y * breath, p.z * breath);
      const depth = clamp((pr.z + 1.9) / 3.8, 0, 1);
      const tw = 0.72 + 0.28 * Math.sin(time * (p.ring ? 2.4 : 1.7) + p.phi * 2.0);
      const sz = p.size * (0.75 + depth * 0.85) * pr.sc * 2.3;
      const alpha = (0.16 + depth * 0.84) * tw * (p.ring ? 0.95 : 0.82) * (light ? 0.9 : 1);
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.drawImage(getSprite(light ? p.light : p.dark, 'orb'), pr.sx - sz / 2, pr.sy - sz / 2, sz, sz);
    }
    ctx.globalAlpha = 1;

    /* 3 — satellites orbiting along the ring with comet trails */
    for (let k = 0; k < 3; k++) {
      const baseA = time * (0.82 + k * 0.13) + k * 2.094;
      const col = pal.sat[k % pal.sat.length];
      const spr = getSprite(col, !light && k === 0 ? 'star' : 'dust');
      for (let j = 11; j >= 0; j--) {
        const a = baseA - j * 0.055;
        const [tx, ty, tz] = tiltRing(Math.cos(a) * RING_R, 0, Math.sin(a) * RING_R);
        const pr = project(tx, ty, tz);
        const depth = clamp((pr.z + 1.6) / 3.2, 0.25, 1);
        const fade = 1 - j / 12;
        const baseSz = light ? (j === 0 ? 0.15 : 0.07) : (j === 0 ? 0.2 : 0.09);
        const sz = R * baseSz * pr.sc * (0.4 + 0.6 * fade) * depth;
        ctx.globalAlpha = Math.min(1, Math.pow(fade, light ? 2.2 : 1.8) * (light ? 0.7 : 0.9));
        ctx.drawImage(spr, pr.sx - sz / 2, pr.sy - sz / 2, sz, sz);
      }
    }
    ctx.globalAlpha = 1;

    /* 4 — core flare */
    const coreSpr = getSprite(pal.core, light ? 'dust' : 'star');
    const coreSize = R * (0.86 + 0.06 * Math.sin(time * 1.7));
    ctx.globalCompositeOperation = light ? 'source-over' : 'lighter';
    ctx.globalAlpha = light ? 0.2 : 0.44;
    ctx.drawImage(coreSpr, cx - coreSize / 2, cy - coreSize / 2, coreSize, coreSize);
    ctx.globalAlpha = 1;

    /* 5 — background shooting comets */
    if (!reducedNow) {
      scene.cometTimer -= dt;
      if (scene.cometTimer <= 0 && scene.comets.length < 3) {
        scene.cometTimer = 2.4 + Math.random() * 2.8;
        const angle = 0.35 + Math.random() * 0.5;
        const speed = 520 + Math.random() * 320;
        scene.comets.push({
          x: Math.random() * w * 0.75,
          y: Math.random() * h * 0.45,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1.15,
          max: 1.15,
          len: 110 + Math.random() * 90,
        });
      }
    }
    ctx.globalCompositeOperation = light ? 'source-over' : 'lighter';
    for (let i = scene.comets.length - 1; i >= 0; i--) {
      const c = scene.comets[i];
      c.life -= dt;
      if (c.life <= 0) {
        scene.comets.splice(i, 1);
        continue;
      }
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      const sp = Math.hypot(c.vx, c.vy) || 1;
      const tx = c.x - (c.vx / sp) * c.len;
      const ty = c.y - (c.vy / sp) * c.len;
      const a = Math.sin((c.life / c.max) * Math.PI);
      const grad = ctx.createLinearGradient(c.x, c.y, tx, ty);
      grad.addColorStop(0, `rgba(${pal.cometRgb}, ${(light ? 0.55 : 0.85) * a})`);
      grad.addColorStop(1, `rgba(${pal.cometRgb}, 0)`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = light ? 1.2 : 1.7;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      const hs = light ? 9 : 15;
      ctx.globalAlpha = 0.9 * a;
      ctx.drawImage(getSprite(pal.comet, 'orb'), c.x - hs / 2, c.y - hs / 2, hs, hs);
      ctx.globalAlpha = 1;
    }

    /* 6 — pointer sparks */
    ctx.globalCompositeOperation = pal.additive ? 'lighter' : 'source-over';
    for (let i = scene.sparks.length - 1; i >= 0; i--) {
      const s = scene.sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        scene.sparks.splice(i, 1);
        continue;
      }
      const drag = 1 - Math.min(1, dt * 2.1);
      s.vx *= drag;
      s.vy *= drag;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const lr = s.life / s.max;
      const sz = s.size * (0.45 + 0.55 * lr);
      ctx.globalAlpha = lr * (light ? 0.55 : 0.95);
      ctx.drawImage(getSprite(s.color, 'orb'), s.x - sz / 2, s.y - sz / 2, sz, sz);
    }
    ctx.globalAlpha = 1;
  });

  const spawnSparks = (x: number, y: number) => {
    if (reducedRef.current) return;
    const now = performance.now();
    const scene = sceneRef.current;
    if (now - scene.nextSpark < 28) return;
    scene.nextSpark = now;
    if (scene.sparks.length > 150) return;
    const pal = themeRef.current === 'light' ? PAL_LIGHT : PAL_DARK;
    for (let i = 0; i < 2; i++) {
      const ang = Math.random() * TAU;
      const sp = 16 + Math.random() * 46;
      const life = 0.4 + Math.random() * 0.5;
      scene.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * sp + 8,
        vy: Math.sin(ang) * sp - 8,
        life,
        max: life,
        size: 4 + Math.random() * 7,
        color: pal.spark[Math.floor(Math.random() * pal.spark.length)],
      });
    }
  };

  return (
    <section
      className="pui-hero"
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const ptr = pointerRef.current;
        ptr.tx = (px / rect.width) * 2 - 1;
        ptr.ty = (py / rect.height) * 2 - 1;
        spawnSparks(px, py);
      }}
      onPointerLeave={() => {
        const ptr = pointerRef.current;
        ptr.tx = 0;
        ptr.ty = 0;
      }}
    >
      <canvas ref={canvasRef} className="pui-hero-canvas" aria-hidden="true" />
      {children}
    </section>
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
      <HeroStage reduced={reduced}>
        <div className="pui-hero-inner">
          <div className="pui-hero-copy">
            <div className="pui-pill">
              <span className="pui-pill-dot" />
              PRISMOTE UI FOR REACT
              <i>v1.0</i>
            </div>
            <h1>
              {lang === 'zh' ? (
                <>
                  <span>会呼吸的</span>
                  <br />
                  <em>粒子界面组件库</em>
                </>
              ) : (
                <>
                  <span>Prism-powered</span>
                  <br />
                  <em>React components</em>
                </>
              )}
            </h1>
            <p>
              {lang === 'zh'
                ? `${CATALOG.length} 个由原生 Canvas 2D 粒子驱动的 React 组件：高密度 streak、棱彩色散、3D 旋度场、DOM 采样浮动面板与全屏扫光主题切换。零外部动画依赖，所有动效按 60fps 实时合成。`
                : `${CATALOG.length} React components powered by native Canvas 2D particles — dense streaks, prism dispersion, 3D curl fields, DOM-sampled floating panels and a full-screen sweep theme toggle. Zero animation dependencies, rendered live at 60fps.`}
            </p>
            <div className="pui-hero-cta">
              <button type="button" className="pui-cta-primary" onClick={() => navigate(CATALOG[0].slug)}>
                {lang === 'zh' ? '浏览全部组件' : 'Explore components'}
                <ArrowRight size={17} />
              </button>
              <button
                type="button"
                className="pui-cta-ghost"
                onClick={() => document.getElementById('components')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              >
                {lang === 'zh' ? '查看组件目录' : 'Browse catalog'}
              </button>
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
                <strong>2</strong>
                <span>{lang === 'zh' ? '主题 · 深空 / 陶瓷白' : 'Themes'}</span>
              </div>
            </div>
          </div>
          <div className="pui-hero-orb-labels" aria-hidden="true">
            <span className="pui-orb-chip c1">Canvas 2D</span>
            <span className="pui-orb-chip c2">60 FPS</span>
            <span className="pui-orb-chip c3">0 deps</span>
          </div>
        </div>
      </HeroStage>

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