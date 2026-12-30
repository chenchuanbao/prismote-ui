// Verify the React docs platform + component interactions in headless Chrome via CDP.
// Usage: node scripts/verify.mjs [baseUrl]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const BASE = process.argv[2] || 'http://127.0.0.1:5288';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9339;
const OUT = path.resolve('preview/v2');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const SLUGS = [
  'button', 'action-button', 'tabs', 'badge', 'slide-to-confirm', 'card', 'slider', 'switch',
  'checkbox', 'select', 'button-group', 'dropdown-menu', 'popover', 'menu', 'search', 'input',
  'dialog', 'accordion', 'toast', 'date-reel', 'dock', 'theme-toggle', 'sweep',
];
const IDLE_PAINTED = new Set(['button', 'badge', 'slide-to-confirm', 'card', 'slider', 'date-reel']);

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pu-verify-chrome-'));
const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profile}`,
    '--window-size=1440,900',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    '--mute-audio',
    '--force-device-scale-factor=1',
    'about:blank',
  ],
  { stdio: 'ignore' },
);

async function waitJson(u) {
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(u);
      if (r.ok) return r.json();
    } catch {}
    await sleep(200);
  }
  throw new Error('no cdp');
}

await waitJson(`http://127.0.0.1:${PORT}/json/version`);
const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => {
  ws.onopen = res;
  ws.onerror = rej;
});
let seq = 0;
const pending = new Map();
const pageErrors = [];
const consoleErrors = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id) {
    const p = pending.get(m.id);
    if (p) {
      pending.delete(m.id);
      m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);
    }
    return;
  }
  if (m.method === 'Runtime.exceptionThrown') {
    pageErrors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  }
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    const txt = m.params.args.map((a) => a.value ?? a.description ?? '').join(' ');
    consoleErrors.push(txt);
  }
};
const send = (method, params = {}) => {
  const id = ++seq;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
};
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};
const shot = async (file) => {
  const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
};

// Count painted pixels on a canvas found by selector (any canvas matching).
const paintedFn = `(sel) => {
  const cvs = [...document.querySelectorAll(sel)];
  let best = 0;
  for (const c of cvs) {
    if (!c.width || !c.height) continue;
    try {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 3; i < d.length; i += 32) if (d[i] > 6) n++;
      if (n > best) best = n;
    } catch (e) {}
  }
  return best;
}`;

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

const report = [];
const log = (line) => {
  console.log(line);
  report.push(line);
};
const click = (sel, idx = 0) => evaluate(`(() => { const el = document.querySelectorAll(${JSON.stringify(sel)})[${idx}]; if (!el) return false; el.scrollIntoView({ block: 'center' }); el.click(); return true; })()`);
const painted = (sel) => evaluate(`(${paintedFn})(${JSON.stringify(sel)})`);
const go = async (slug) => {
  await evaluate(`location.hash = '#/ui/${slug}'`);
  await sleep(1300);
};
const errStr = () =>
  pageErrors.length ? ` :: ERR ${pageErrors[0].slice(0, 160)}` : consoleErrors.length ? ` :: CONSOLE ${consoleErrors[0].slice(0, 160)}` : '';

await send('Page.bringToFront');
await send('Page.navigate', { url: `${BASE}/#/` });
for (let i = 0; i < 40; i++) {
  await sleep(250);
  if (await evaluate(`document.querySelectorAll('.pui-card').length > 0`)) break;
}
await sleep(700);
await shot(path.join(OUT, 'home.png'));
const homeCards = await evaluate(`document.querySelectorAll('.pui-card').length`);
log(`home cards: ${homeCards}${errStr()}`);

for (const slug of SLUGS) {
  pageErrors.length = 0;
  consoleErrors.length = 0;
  await go(slug);
  const probe = await evaluate(`(() => {
    const stage = document.querySelector('.pui-stage');
    return {
      title: document.querySelector('.pui-comp-title')?.textContent || '',
      stageChildren: stage ? stage.children.length : 0,
      canvases: stage ? stage.querySelectorAll('canvas').length : 0,
    };
  })()`);
  const p0 = await painted('.pui-stage canvas');
  await shot(path.join(OUT, `${slug}.png`));
  const ok = probe.title && probe.stageChildren > 0 && pageErrors.length === 0 && (!IDLE_PAINTED.has(slug) || p0 > 0);
  log(`${ok ? 'PASS' : 'FAIL'} load ${slug.padEnd(16)} canvases=${probe.canvases} painted=${p0}${errStr()}`);
}

/* ---------------- interaction probes ---------------- */
pageErrors.length = 0;
consoleErrors.length = 0;
const probe = async (name, slug, fn, files = []) => {
  pageErrors.length = 0;
  consoleErrors.length = 0;
  await go(slug);
  const res = await fn();
  for (const [suffix, wait] of files) {
    if (wait) await sleep(wait);
    await shot(path.join(OUT, `${slug}-${suffix}.png`));
  }
  log(`${pageErrors.length === 0 ? 'INFO' : 'ERR '} ${name.padEnd(22)} ${res}${errStr()}`);
};

await probe('select enter', 'select', async () => {
  await click('.pn-select-trigger');
  await sleep(220);
  const mid = await painted('.pn-select-canvas');
  await shot(path.join(OUT, 'select-enter.png'));
  await sleep(700);
  const opts = await evaluate(`document.querySelectorAll('.pn-select-option').length`);
  return `midPainted=${mid} options=${opts}`;
});

await probe('dropdown enter', 'dropdown-menu', async () => {
  await click('.pn-dd-trigger');
  await sleep(220);
  const mid = await painted('.pn-dd-canvas');
  await shot(path.join(OUT, 'dropdown-enter.png'));
  await sleep(700);
  const items = await evaluate(`document.querySelectorAll('.pn-dd-item').length`);
  await shot(path.join(OUT, 'dropdown-open.png'));
  return `midPainted=${mid} items=${items}`;
});

await probe('popover enter', 'popover', async () => {
  await click('.pn-pop-trigger');
  await sleep(240);
  const mid = await painted('.pn-pop-canvas');
  await shot(path.join(OUT, 'popover-enter.png'));
  await sleep(700);
  const panel = await evaluate(`!!document.querySelector('.pn-pop-panel')`);
  await shot(path.join(OUT, 'popover-open.png'));
  return `midPainted=${mid} panel=${panel}`;
});

await probe('dialog enter/close', 'dialog', async () => {
  await click('.pui-stage .pn-btn');
  await sleep(280);
  const mid = await painted('.pn-dialog-canvas');
  const open = await evaluate(`!!document.querySelector('.pn-dialog-panel')`);
  await shot(path.join(OUT, 'dialog-enter.png'));
  await sleep(800);
  await click('.pn-dialog-close');
  await sleep(260);
  const leave = await painted('.pn-dialog-canvas');
  await shot(path.join(OUT, 'dialog-leave.png'));
  await sleep(900);
  const gone = await evaluate(`!document.querySelector('.pn-dialog-panel')`);
  return `midPainted=${mid} open=${open} leavePainted=${leave} gone=${gone}`;
});

await probe('toast enter', 'toast', async () => {
  await click('.pui-stage .pn-btn');
  await sleep(260);
  const mid = await painted('.pn-toast-canvas');
  const slots = await evaluate(`document.querySelectorAll('.pn-toast-slot').length`);
  await shot(path.join(OUT, 'toast-enter.png'));
  await sleep(800);
  const vis = await evaluate(`!!document.querySelector('.pn-toast-slot.is-visible')`);
  const orbit = await painted('.pn-toast-canvas');
  await shot(path.join(OUT, 'toast-visible.png'));
  return `midPainted=${mid} slots=${slots} visible=${vis} orbitPainted=${orbit}`;
});

await probe('checkbox toggle', 'checkbox', async () => {
  await click('.pui-stage .pn-check-row');
  await sleep(220);
  const mid = await painted('.pn-check-fx');
  await shot(path.join(OUT, 'checkbox-toggle.png'));
  return `midPainted=${mid}`;
});

await probe('switch toggle', 'switch', async () => {
  await click('.pui-stage .pn-switch-row');
  await sleep(220);
  const mid = await painted('.pn-switch-fx');
  await shot(path.join(OUT, 'switch-toggle.png'));
  return `midPainted=${mid}`;
});

await probe('tabs switch', 'tabs', async () => {
  await click('.pui-stage .pn-tab', 2);
  await sleep(200);
  const mid = await painted('.pn-tabs-fx');
  await shot(path.join(OUT, 'tabs-switch.png'));
  return `midPainted=${mid}`;
});

await probe('button-group switch', 'button-group', async () => {
  await click('.pui-stage .pn-bg-item', 2);
  await sleep(240);
  const mid = await painted('.pn-bg-fx');
  await shot(path.join(OUT, 'button-group-switch.png'));
  return `midPainted=${mid}`;
});

await probe('menu switch', 'menu', async () => {
  await click('.pui-stage .pn-menu-item', 3);
  await sleep(200);
  const mid = await painted('.pn-menu-fx');
  await shot(path.join(OUT, 'menu-switch.png'));
  return `midPainted=${mid}`;
});

await probe('search focus/type', 'search', async () => {
  await evaluate(`document.querySelector('.pn-search-input').focus()`);
  await sleep(230);
  const focusPainted = await painted('.pn-search-fx');
  await evaluate(`(() => {
    const inp = document.querySelector('.pn-search-input');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(inp, 'doc');
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await sleep(320);
  const results = await evaluate(`document.querySelectorAll('.pn-sr-item').length`);
  const resPainted = await painted('.pn-sr-canvas');
  await shot(path.join(OUT, 'search-type.png'));
  return `focusPainted=${focusPainted} results=${results} resultPainted=${resPainted}`;
});

await probe('input focus/type', 'input', async () => {
  await evaluate(`document.querySelector('.pn-input-native').focus()`);
  await sleep(230);
  const focusPainted = await painted('.pn-input-fx');
  await evaluate(`(() => {
    const inp = document.querySelector('.pn-input-native');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(inp, 'hello@');
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await sleep(260);
  const typePainted = await painted('.pn-input-fx');
  await shot(path.join(OUT, 'input-type.png'));
  return `focusPainted=${focusPainted} typePainted=${typePainted}`;
});

await probe('accordion toggle', 'accordion', async () => {
  await click('.pui-stage .pn-acc-trigger', 1);
  await sleep(240);
  const mid = await painted('.pn-acc-fx');
  await shot(path.join(OUT, 'accordion-toggle.png'));
  return `midPainted=${mid}`;
});

await probe('date-reel preset', 'date-reel', async () => {
  await click('.pui-stage .pn-reel-pill:nth-child(3)');
  await sleep(240);
  const mid = await painted('.pn-reel-fx');
  await shot(path.join(OUT, 'date-reel-preset.png'));
  return `midPainted=${mid}`;
});

await probe('dock open + absorb', 'dock', async () => {
  await click('.pn-dock-trigger');
  await sleep(230);
  const enter = await painted('.pn-dock-panel-canvas');
  await shot(path.join(OUT, 'dock-enter.png'));
  await sleep(700);
  const panel = await evaluate(`!!document.querySelector('.pn-dock-panel')`);
  await click('.pui-absorb-row .pn-btn');
  await sleep(520);
  const ov = await painted('.pn-dock-overlay-canvas');
  await shot(path.join(OUT, 'dock-absorb.png'));
  await sleep(1100);
  const items = await evaluate(`document.querySelectorAll('.pn-dock-item').length`);
  await shot(path.join(OUT, 'dock-after.png'));
  return `enterPainted=${enter} panel=${panel} overlayPainted=${ov} items=${items}`;
});

await probe('action-button pending', 'action-button', async () => {
  await click('.pui-stage .pn-action-btn');
  await sleep(300);
  const mid = await painted('.pui-stage canvas');
  await shot(path.join(OUT, 'action-button-pending.png'));
  return `midPainted=${mid}`;
});

await probe('theme sweep', 'theme-toggle', async () => {
  await click('.pn-theme-toggle');
  await sleep(480);
  const sw = await evaluate(`(() => {
    const c = document.querySelector('.pn-sweep-canvas');
    if (!c) return { exists: false, painted: 0, theme: document.documentElement.dataset.puiTheme };
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0; for (let i = 3; i < d.length; i += 64) if (d[i] > 6) n++;
    return { exists: true, painted: n, theme: document.documentElement.dataset.puiTheme };
  })()`);
  await shot(path.join(OUT, 'theme-sweep-mid.png'));
  await sleep(1400);
  await sleep(800);
  const end = await evaluate(`document.documentElement.dataset.puiTheme`);
  await shot(path.join(OUT, 'theme-light.png'));
  await click('.pn-theme-toggle');
  await sleep(1500);
  await sleep(1200);
  const back = await evaluate(`document.documentElement.dataset.puiTheme`);
  return `sweep=${JSON.stringify(sw)} end=${end} back=${back}`;
});

await probe('sweep standalone', 'sweep', async () => {
  await click('.pui-stage .pn-btn');
  await sleep(480);
  const n = await painted('.pn-sweep-canvas');
  await shot(path.join(OUT, 'sweep-running.png'));
  await sleep(1100);
  return `painted=${n}`;
});

fs.writeFileSync(path.join(OUT, 'verify-report.txt'), report.join('\n') + '\n');
ws.close();
chrome.kill();
process.exit(0);