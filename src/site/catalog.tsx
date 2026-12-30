import React, { useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, Copy, Download, Sparkles, Trash2, X } from 'lucide-react';
import {
  Accordion,
  ActionButton,
  Badge,
  Button,
  ButtonGroup,
  Card,
  Checkbox,
  DateReel,
  Dialog,
  Dock,
  DropdownMenu,
  Input,
  Menu,
  Popover,
  Search,
  Select,
  SlideToConfirm,
  Slider,
  Switch,
  Tabs,
  ThemeToggle,
  ToastContainer,
  dismissToast,
  toast,
  triggerSweep,
  DockHandle,
} from '../lib';

export type Lang = 'zh' | 'en';

export interface PropRow {
  name: string;
  type: string;
  def: string;
  zh: string;
  en: string;
}

export interface CatalogEntry {
  slug: string;
  name: string;
  zh: string;
  tagZh: string;
  tagEn: string;
  descZh: string;
  descEn: string;
  code: string;
  props: PropRow[];
  Demo: React.FC<{ lang: Lang }>;
}

const p = (name: string, type: string, def: string, zh: string, en: string): PropRow => ({
  name,
  type,
  def,
  zh,
  en,
});

/* -------------------------------------------------------------------------- */
/* Demos                                                                      */
/* -------------------------------------------------------------------------- */

function ButtonDemo() {
  const [loading, setLoading] = useState(false);
  return (
    <>
      <div className="pui-row">
        <Button tone="sky">开始构建</Button>
        <Button tone="emerald" variant="constellation">
          生成粒子
        </Button>
        <Button tone="rose" variant="ghost">
          清除画布
        </Button>
      </div>
      <div className="pui-row">
        <Button size="sm" tone="chrome">
          小号 Small
        </Button>
        <Button size="md" tone="amber">
          中号 Medium
        </Button>
        <Button size="lg" tone="violet">
          大号 Large
        </Button>
        <Button
          tone="sky"
          loading={loading}
          onClick={() => {
            setLoading(true);
            window.setTimeout(() => setLoading(false), 1800);
          }}
        >
          {loading ? '合成中…' : '加载态'}
        </Button>
      </div>
      <p className="pui-hint">magnetic 带磁吸与材质化入场；constellation 在按钮周界布星点；ghost 仅保留文字粒子高亮。</p>
    </>
  );
}

function ActionButtonDemo() {
  return (
    <div className="pui-row">
      <ActionButton
        label="部署到生产"
        pendingLabel="正在部署"
        successLabel="部署完成"
        errorLabel="部署失败"
        action={() => new Promise<void>((resolve) => window.setTimeout(resolve, 1400))}
      />
      <ActionButton
        label="触发失败示例"
        pendingLabel="同步中"
        errorLabel="同步失败"
        action={() => new Promise<void>((_, reject) => window.setTimeout(() => reject(new Error('fail')), 1100))}
      />
    </div>
  );
}

function TabsDemo() {
  return (
    <Tabs
      items={[
        { value: 'overview', label: '概览' },
        { value: 'engine', label: '引擎', badge: '01' },
        { value: 'tokens', label: 'Token' },
        { value: 'changelog', label: '更新', badge: 'v2' },
      ]}
      defaultValue="overview"
    />
  );
}

function BadgeDemo() {
  return (
    <div className="pui-row">
      <Badge tone="sky" pulse>
        实时渲染
      </Badge>
      <Badge tone="emerald" pulse>
        已同步
      </Badge>
      <Badge tone="amber">Beta</Badge>
      <Badge tone="rose">离线</Badge>
      <Badge tone="violet" dot={false}>
        Canvas 2D
      </Badge>
      <Badge tone="chrome" dot={false}>
        React 18
      </Badge>
    </div>
  );
}

function SlideDemo() {
  const [n, setN] = useState(0);
  return (
    <div className="pui-col" style={{ alignItems: 'center' }}>
      <SlideToConfirm
        label="向右滑动确认部署"
        pendingLabel="正在部署…"
        confirmedLabel="部署成功"
        onConfirm={() => new Promise<void>((resolve) => window.setTimeout(resolve, 1200))}
        onConfirmed={() => setN((v) => v + 1)}
      />
      <p className="pui-hint">已确认次数：{n}（组件确认后会回到初始态，可继续滑动）</p>
    </div>
  );
}

function CardDemo() {
  return (
    <div className="pui-row" style={{ alignItems: 'stretch' }}>
      <Card variant="starfield" accent="#38bdf8" interactive>
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: '#38bdf8', letterSpacing: '0.12em' }}>
            STARFIELD
          </div>
          <h3 style={{ margin: '10px 0 8px', fontSize: 19 }}>星野卡片</h3>
          <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, opacity: 0.72 }}>
            悬停时星尘沿卡片周界流动，棱镜色散在鼠标附近增强。
          </p>
        </div>
      </Card>
      <Card variant="lattice" accent="#34d399" interactive>
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: '#34d399', letterSpacing: '0.12em' }}>
            LATTICE
          </div>
          <h3 style={{ margin: '10px 0 8px', fontSize: 19 }}>晶格卡片</h3>
          <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, opacity: 0.72 }}>
            内部为 3D 投影点阵，鼠标靠近时产生波浪位移与高亮。
          </p>
        </div>
      </Card>
    </div>
  );
}

function SliderDemo() {
  const [v, setV] = useState(64);
  return (
    <div className="pui-col">
      <Slider label="粒子密度" unit="%" min={0} max={100} defaultValue={64} onChange={setV} />
      <Slider label="尾迹长度" unit="px" min={0} max={120} defaultValue={36} />
      <p className="pui-hint">当前粒子密度：{v}%</p>
    </div>
  );
}

function SwitchDemo() {
  const [on, setOn] = useState(true);
  return (
    <div className="pui-col">
      <Switch label="实时粒子模拟" description="开启后每个组件按 60fps 持续驱动 Canvas 场。" defaultChecked />
      <Switch label="减少动态效果" description="关闭后动画立即停帧。" onChange={setOn} />
      <p className="pui-hint">第二个开关状态：{on ? '开' : '关'}</p>
    </div>
  );
}

function CheckboxDemo() {
  const [a, setA] = useState(true);
  const [b, setB] = useState(false);
  return (
    <div className="pui-col">
      <Checkbox
        label="启用硬件加速"
        description="勾选时 58 个 forge 粒子从 26–62px 外螺旋汇聚成对勾。"
        checked={a}
        onChange={setA}
      />
      <Checkbox label="发送使用统计" description="取消勾选时 62 个粒子碎裂散开。" checked={b} onChange={setB} />
      <Checkbox label="已禁用" description="禁用态不响应粒子交互。" disabled />
    </div>
  );
}

function SelectDemo() {
  return (
    <div className="pui-col">
      <Select
        label="渲染引擎"
        defaultValue="coalesce"
        options={[
          { value: 'coalesce', label: 'Centripetal Condensation', hint: '阻尼弹簧汇聚，默认引擎' },
          { value: 'orbit', label: 'Orbital Lattice', hint: '轨道晶格与周界流动' },
          { value: 'dissolve', label: 'Curl Dissolve', hint: '3D 旋度场消散' },
          { value: 'streak', label: 'Streak Prism', hint: '高密度拖尾 + 棱彩重影' },
        ]}
      />
    </div>
  );
}

function ButtonGroupDemo() {
  const [v, setV] = useState('week');
  return (
    <div className="pui-row" style={{ flexDirection: 'column' }}>
      <ButtonGroup
        items={[
          { value: 'day', label: '日' },
          { value: 'week', label: '周' },
          { value: 'month', label: '月' },
          { value: 'year', label: '年' },
        ]}
        value={v}
        onChange={setV}
      />
      <p className="pui-hint">当前视图：{v}</p>
    </div>
  );
}

function DropdownDemo({ lang }: { lang: Lang }) {
  return (
    <DropdownMenu
      triggerLabel="项目操作"
      items={[
        { id: 'duplicate', label: lang === 'zh' ? '创建副本' : 'Duplicate', shortcut: '⌘D' },
        { id: 'rename', label: lang === 'zh' ? '重命名' : 'Rename', shortcut: 'F2' },
        { id: 'export', label: lang === 'zh' ? '导出代码' : 'Export code', shortcut: '⌘E' },
        { divider: true },
        { id: 'delete', label: lang === 'zh' ? '删除项目' : 'Delete', danger: true, shortcut: '⌫' },
      ]}
      onSelect={(it) => toast({ tone: it.danger ? 'error' : 'info', title: it.label || 'Action' })}
    />
  );
}

function PopoverDemo() {
  return (
    <div className="pui-row">
      <Popover triggerLabel="查看渲染管线" title="Canvas 2D 粒子管线" placement="bottom">
        <p style={{ margin: 0, fontSize: 13, lineHeight: 1.65, opacity: 0.85 }}>
          48px 精灵缓存 → 3D 旋度场 → 透视投影 → streak / 棱彩重影 / HDR 叠加。整套内核零依赖，直接操作 Canvas 2D。
        </p>
      </Popover>
      <Popover triggerLabel="顶部弹出" title="快捷键" placement="top">
        <p style={{ margin: 0, fontSize: 13, lineHeight: 1.65, opacity: 0.85 }}>
          ⌘K 搜索 · ⌘D 复制 · Esc 关闭面板
        </p>
      </Popover>
    </div>
  );
}

function MenuDemo() {
  return (
    <Menu
      defaultValue="overview"
      items={[
        { value: 'overview', label: '总览', meta: '01' },
        { value: 'components', label: '组件库', meta: '22' },
        { value: 'tokens', label: '设计 Token', meta: '36' },
        { value: 'changelog', label: '更新日志', meta: 'v2.4' },
      ]}
    />
  );
}

function SearchDemo() {
  return (
    <div className="pui-col">
      <Search
        placeholder="搜索组件或引擎…"
        items={[
          { value: 'button', label: 'Particle Button', category: 'Action' },
          { value: 'action-button', label: 'Action Button', category: 'Action' },
          { value: 'tabs', label: 'Particle Tabs', category: 'Navigation' },
          { value: 'badge', label: 'Particle Badge', category: 'Display' },
          { value: 'dock', label: 'Particle Dock', category: 'Layout' },
          { value: 'date-reel', label: 'Date Reel', category: 'Input' },
          { value: 'dialog', label: 'Particle Dialog', category: 'Overlay' },
          { value: 'sweep', label: 'Theme Sweep', category: 'Overlay' },
        ]}
        onSelect={(it) => toast({ tone: 'success', title: it.label, message: `category: ${it.category}` })}
      />
      <p className="pui-hint">聚焦后输入触发粒子响应与爆散；结果面板使用统一浮动面板动效。</p>
    </div>
  );
}

function InputDemo() {
  const [email, setEmail] = useState('');
  const touched = email.length > 0;
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const state = !touched ? 'idle' : valid ? 'success' : 'error';
  return (
    <div className="pui-col">
      <Input
        label="工作邮箱"
        hint="用于接收部署通知"
        placeholder="you@company.com"
        clearable
        value={email}
        state={state}
        feedback={touched ? (valid ? '邮箱格式正确' : '请输入有效的邮箱地址') : undefined}
        onChange={setEmail}
      />
      <Input label="项目名称" placeholder="particle-ui" clearable defaultValue="" />
      <Input label="只读禁用项" placeholder="不可编辑" disabled />
    </div>
  );
}

function DialogDemo({ lang }: { lang: Lang }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button tone="sky" onClick={() => setOpen(true)}>
        {lang === 'zh' ? '打开 Dialog' : 'Open Dialog'}
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        kicker="DEPLOY"
        title={lang === 'zh' ? '确认发布到生产环境？' : 'Publish to production?'}
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
              {lang === 'zh' ? '取消' : 'Cancel'}
            </Button>
            <Button
              size="sm"
              tone="emerald"
              onClick={() => {
                setOpen(false);
                toast({ tone: 'success', title: lang === 'zh' ? '已开始发布' : 'Release started' });
              }}
            >
              {lang === 'zh' ? '确认发布' : 'Publish'}
            </Button>
          </>
        }
      >
        <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.7, opacity: 0.85 }}>
          {lang === 'zh'
            ? '面板开合时还原 DOM 采样：边缘轮廓粒子飞入汇聚、正文文字粒子由远及近成形，关闭时按 3D 旋度场消散并迸发火花。'
            : 'On open, DOM-sampled rim, body and text particles fly in and coalesce; on close they dissolve through a 3D curl field with sparks.'}
        </p>
      </Dialog>
    </>
  );
}

function AccordionDemo() {
  return (
    <div className="pui-col" style={{ width: 'min(560px, 100%)' }}>
      <Accordion
        defaultOpen="engine"
        items={[
          {
            value: 'engine',
            title: '粒子引擎是怎么工作的？',
            content:
              '每个组件内部的 Canvas 2D 逐帧驱动几千个带 3D 坐标的粒子，经过旋度场扰动、透视投影、streak 拖尾与棱彩重影后以 HDR 叠加方式绘制。',
          },
          {
            value: 'dom',
            title: '面板为什么能“还原”真实 DOM？',
            content:
              '浮层打开时会对真实 DOM 节点采样：周界轮廓、内部晶格、文字像素三层粒子分别从外向内汇聚，所以最终粒子形态和真实界面完全一致。',
          },
          {
            value: 'theme',
            title: '主题切换为什么是全屏扫光？',
            content:
              '切换主题时从触发点向外发射 2300 个粒子构成波前（约 22% 聚集在原点形成爆发核心），波前推进到约 30% 时同步翻转 DOM 主题，棱彩色散随波前扩散到屏幕边缘。',
          },
        ]}
      />
    </div>
  );
}

function DateReelDemo() {
  return <DateReel />;
}

function ToastDemo() {
  const fire = (tone: 'info' | 'success' | 'warning' | 'error' | 'loading' | 'chrome') => {
    const titles: Record<string, string> = {
      info: '同步完成',
      success: '部署成功',
      warning: '额度即将用完',
      error: '构建失败',
      loading: '正在生成粒子…',
      chrome: '已保存草稿',
    };
    toast({
      tone,
      title: titles[tone],
      message: tone === 'error' ? '查看日志以定位问题' : '点击右上角可关闭',
      position: 'top-right',
      duration: tone === 'loading' ? 0 : 4200,
      action: tone === 'error' ? { label: '重试', onClick: () => {} } : undefined,
    });
  };
  return (
    <div className="pui-row">
      <Button size="sm" tone="sky" onClick={() => fire('info')}>
        Info
      </Button>
      <Button size="sm" tone="emerald" onClick={() => fire('success')}>
        Success
      </Button>
      <Button size="sm" tone="amber" onClick={() => fire('warning')}>
        Warning
      </Button>
      <Button size="sm" tone="rose" onClick={() => fire('error')}>
        Error
      </Button>
      <Button size="sm" tone="violet" onClick={() => fire('loading')}>
        Loading
      </Button>
      <Button size="sm" tone="chrome" onClick={() => fire('chrome')}>
        Chrome
      </Button>
    </div>
  );
}

function ThemeToggleDemo() {
  return (
    <div className="pui-row">
      <ThemeToggle />
      <ThemeToggle showLabel />
    </div>
  );
}

function SweepDemo() {
  const run = (e: React.MouseEvent) => {
    triggerSweep({ x: e.clientX, y: e.clientY, direction: 'radial' });
  };
  return (
    <>
      <Button tone="sky" onClick={run}>
        从点击位置发起扫光
      </Button>
      <p className="pui-hint">触发 2300 个 orb / star / bokeh 粒子组成的 HDR 加色波前，约 30% 处翻转遮罩揭示主题，支持 radial / top / bottom / left / right 五个方向。</p>
    </>
  );
}

function DockDemo() {
  const dockRef = useRef<DockHandle | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  return (
    <>
      <div className="pui-absorb-row">
        <div ref={cardRef} className="pui-absorb-card">
          <strong>被吸收的源卡片</strong>
          <span>点击右侧按钮后，该节点的边缘、文字与晶格会被采样成粒子流吸进 Dock 触发器，并作为一条任务出现在面板中。</span>
        </div>
        <Button
          tone="sky"
          variant="constellation"
          onClick={() => {
            dockRef.current?.absorb(cardRef.current, {
              id: `task-${Date.now()}`,
              title: '吸收源卡片',
              meta: '来自 DOM 采样流',
              status: '待处理',
              tone: 'sky',
            });
          }}
        >
          吸收这张卡片
        </Button>
      </div>
      <Dock
        ref={dockRef}
        label="任务中心"
        panelTitle="任务队列"
        clearLabel="清空"
        emptyText="暂无任务"
        tone="sky"
        placement="bottom"
        onAbsorbed={(it) => toast({ tone: 'success', title: '已吸收', message: it?.title || '任务已进入队列' })}
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Catalog                                                                    */
/* -------------------------------------------------------------------------- */

const BASE: CatalogEntry[] = [
  {
    slug: 'button',
    name: 'Button',
    zh: '粒子按钮',
    tagZh: '磁性材质按钮 · 三种变体',
    tagEn: 'Magnetic material button with three variants',
    descZh:
      '主操作按钮。底层 Canvas 驱动周界粒子、磁通弧与材质化入场：点击时粒子从 3D 深度螺旋汇聚到按钮轮廓，同时伴随棱镜色散与高光扫过。',
    descEn:
      'Primary action button. A Canvas layer drives rim particles, flux arcs and a materialize entrance: on mount, particles spiral in from 3D depth onto the button contour with prism dispersion and sheen.',
    code: `import { Button } from 'prismote-ui';

<Button tone="sky">开始构建</Button>
<Button tone="emerald" variant="constellation">生成粒子</Button>
<Button tone="rose" variant="ghost">清除画布</Button>
<Button tone="amber" size="lg" loading>加载态</Button>`,
    props: [
      p('variant', "'magnetic' | 'constellation' | 'ghost'", "'magnetic'", '按钮变体：磁吸 / 星点 / 幽灵', 'Visual variant'),
      p('tone', 'Tone', "'chrome'", '色板：chrome / emerald / sky / rose / amber / violet / crimson', 'Palette'),
      p('size', "'sm' | 'md' | 'lg'", "'md'", '尺寸', 'Size'),
      p('loading', 'boolean', 'false', '显示加载旋转并禁用交互', 'Show spinner and block interaction'),
    ],
    Demo: ButtonDemo,
  },
  {
    slug: 'action-button',
    name: 'Action Button',
    zh: '异步动作按钮',
    tagZh: '四阶段状态机 · 磁通弧',
    tagEn: 'Four-phase async state machine',
    descZh:
      '用于异步操作的状态按钮：idle → pending → success / error 四阶段切换，每个阶段都有独立的粒子行为（磁通弧旋转、对勾汇聚、错误抖动与碎裂）。',
    descEn:
      'Async state button with idle → pending → success / error phases, each phase with its own particle choreography: rotating flux arcs, converging check mark, error shake and shatter.',
    code: `<ActionButton
  label="部署到生产"
  pendingLabel="正在部署"
  successLabel="部署完成"
  errorLabel="部署失败"
  action={async () => { await deploy(); }}
/>`,
    props: [
      p('label', 'ReactNode', '—', '默认态文案', 'Idle label'),
      p('pendingLabel', 'ReactNode', '—', '加载中文案', 'Pending label'),
      p('successLabel', 'ReactNode', '—', '成功文案', 'Success label'),
      p('errorLabel', 'ReactNode', '—', '失败文案', 'Error label'),
      p('action', '() => Promise<unknown> | unknown', '—', '异步动作，resolve 成功 / reject 失败', 'Async action; resolve = success, reject = error'),
      p('resetDelay', 'number', '—', '成功后自动复位延迟 (ms)', 'Auto-reset delay after success (ms)'),
      p('onStatusChange', '(status: ActionStatus) => void', '—', '状态变化回调', 'Status change callback'),
    ],
    Demo: ActionButtonDemo,
  },
  {
    slug: 'tabs',
    name: 'Tabs',
    zh: '粒子选项页',
    tagZh: '滑动指示器 + 粒子拖尾',
    tagEn: 'Sliding indicator with particle trail',
    descZh:
      '分段切换组件。高亮胶囊是一个会随选中项滑动的玻璃透镜，切换过程中沿轨道拖出粒子尾迹并触发周界闪光。',
    descEn:
      'Segmented switcher. The active pill is a sliding glass lens that trails particles along the track and flashes its rim during transitions.',
    code: `<Tabs
  items={[
    { value: 'overview', label: '概览' },
    { value: 'engine', label: '引擎', badge: '01' },
    { value: 'tokens', label: 'Token' },
  ]}
  defaultValue="overview"
/>`,
    props: [
      p('items', 'ParticleTabItem[]', '—', '选项：{ value, label, badge? }', 'Items: { value, label, badge? }'),
      p('value', 'string', '—', '受控当前值', 'Controlled value'),
      p('defaultValue', 'string', '—', '非受控初始值', 'Initial uncontrolled value'),
      p('onChange', '(value: string) => void', '—', '切换回调', 'Change callback'),
    ],
    Demo: TabsDemo,
  },
  {
    slug: 'badge',
    name: 'Badge',
    zh: '粒子徽章',
    tagZh: '玻璃胶囊 + 脉冲核心',
    tagEn: 'Glass capsule with pulsing core',
    descZh:
      '状态徽章。外壳为玻璃胶囊，内部带 3D 投影的粒子核心点；pulse 开启时周界闪烁粒子与核心辉光持续呼吸。',
    descEn:
      'Status badge. A glass capsule with a projected particle core; enabling pulse keeps perimeter glints and core glow breathing.',
    code: `<Badge tone="sky" pulse>实时渲染</Badge>
<Badge tone="amber">Beta</Badge>
<Badge tone="violet" dot={false}>Canvas 2D</Badge>`,
    props: [
      p('tone', 'Tone', "'chrome'", '色板', 'Palette'),
      p('dot', 'boolean', 'true', '是否显示核心粒子点', 'Show core particle'),
      p('pulse', 'boolean', 'false', '是否持续脉冲闪烁', 'Continuous pulse'),
    ],
    Demo: BadgeDemo,
  },
  {
    slug: 'slide-to-confirm',
    name: 'Slide to Confirm',
    zh: '滑动确认',
    tagZh: '拖拽确认 · 粒子拖尾解锁',
    tagEn: 'Drag-to-confirm with particle tail',
    descZh:
      '防误触的高风险操作确认条。拖动时手柄后方拖出细碎粒子尾迹，轨道内光带与手柄同步推进，滑到末端松开后进入 pending / confirmed 状态并触发粒子散开。',
    descEn:
      'High-stakes drag confirmation. Dragging leaves a fine particle tail behind the thumb while the track light band follows the thumb; releasing near the end enters pending / confirmed states with a restrained particle burst.',
    code: `<SlideToConfirm
  label="向右滑动确认部署"
  pendingLabel="正在部署…"
  confirmedLabel="部署成功"
  onConfirm={async () => { await deploy(); }}
/>`,
    props: [
      p('label', 'string', '—', '默认提示文案', 'Idle label'),
      p('pendingLabel', 'string', '—', '处理中文案', 'Pending label'),
      p('confirmedLabel', 'string', '—', '成功文案', 'Confirmed label'),
      p('onConfirm', '() => Promise<unknown> | unknown', '—', '确认动作', 'Confirm action'),
      p('onConfirmed', '() => void', '—', '成功后的回调', 'Called after success'),
    ],
    Demo: SlideDemo,
  },
  {
    slug: 'card',
    name: 'Card',
    zh: '粒子卡片',
    tagZh: '星野 / 晶格 两种背景场',
    tagEn: 'Starfield / lattice particle backdrop',
    descZh:
      '内容卡片。内置两种粒子背景场：starfield 为 3D 投影星野 + 鼠标涟漪；lattice 为规则晶格点阵 + 鼠标波浪扰动。',
    descEn:
      'Content card with two particle backdrops: starfield (projected starfield with pointer ripples) and lattice (regular point grid with pointer wave displacement).',
    code: `<Card variant="starfield" accent="#38bdf8" interactive>
  <h3>星野卡片</h3>
</Card>
<Card variant="lattice" accent="#34d399" interactive>
  <h3>晶格卡片</h3>
</Card>`,
    props: [
      p('variant', "'starfield' | 'lattice'", "'starfield'", '背景粒子场类型', 'Backdrop type'),
      p('accent', 'string', '—', '强调色', 'Accent color'),
      p('interactive', 'boolean', 'false', '开启鼠标交互波纹', 'Enable pointer interaction'),
    ],
    Demo: CardDemo,
  },
  {
    slug: 'slider',
    name: 'Slider',
    zh: '粒子滑块',
    tagZh: '轨道粒子流 + 值气泡',
    tagEn: 'Track particle stream with value tooltip',
    descZh:
      '数值滑块。轨道内粒子沿进度方向流动，拖动手柄时手柄周界喷射火花并显示等宽数值气泡。',
    descEn:
      'Range slider. Particles stream along the filled track; dragging emits sparks from the thumb and shows a monospace value tooltip.',
    code: `<Slider label="粒子密度" unit="%" min={0} max={100} defaultValue={64} />`,
    props: [
      p('value', 'number', '—', '受控值', 'Controlled value'),
      p('defaultValue', 'number', '—', '初始值', 'Initial value'),
      p('min', 'number', '0', '最小值', 'Min'),
      p('max', 'number', '100', '最大值', 'Max'),
      p('step', 'number', '1', '步长', 'Step'),
      p('label', 'string', '—', '标签', 'Label'),
      p('unit', 'string', '—', '单位后缀', 'Unit suffix'),
      p('showValue', 'boolean', 'true', '显示数值气泡', 'Show value tooltip'),
      p('onChange', '(value: number) => void', '—', '值变化回调', 'Change callback'),
    ],
    Demo: SliderDemo,
  },
  {
    slug: 'switch',
    name: 'Switch',
    zh: '粒子开关',
    tagZh: '双螺旋粒子流',
    tagEn: 'Double-helix particle flow',
    descZh:
      '拨动开关。切换时滑块周界迸发 76 个能量流粒子形成双螺旋流动，轨道填充同步渐变。',
    descEn:
      'Toggle switch. Flipping bursts 76 energy-flow particles along a double helix around the thumb while the track fill animates.',
    code: `<Switch
  label="实时粒子模拟"
  description="开启后每个组件按 60fps 持续驱动 Canvas 场。"
  defaultChecked
/>`,
    props: [
      p('checked', 'boolean', '—', '受控状态', 'Controlled state'),
      p('defaultChecked', 'boolean', 'false', '初始状态', 'Initial state'),
      p('label', 'string', '—', '主标签', 'Label'),
      p('description', 'string', '—', '说明文字', 'Description'),
      p('disabled', 'boolean', 'false', '禁用', 'Disabled'),
      p('onChange', '(checked: boolean) => void', '—', '变化回调', 'Change callback'),
    ],
    Demo: SwitchDemo,
  },
  {
    slug: 'checkbox',
    name: 'Checkbox',
    zh: '粒子复选框',
    tagZh: '螺旋汇聚对勾 / 碎裂取消',
    tagEn: 'Swirl-forged check / shatter on uncheck',
    descZh:
      '复选框。勾选时 58 个 forge 粒子从对勾轮廓外 26–62px 螺旋汇聚成形，落定后迸发 28 个 burst 粒子；取消勾选时 62 个粒子从对勾路径碎裂散开并伴随抖动。',
    descEn:
      'Checkbox. Checking swirls 58 forge particles in from 26–62px outside the check path, then bursts 28 particles once they land; unchecking shatters 62 particles off the path with a shake.',
    code: `<Checkbox
  label="启用硬件加速"
  description="勾选时 58 个 forge 粒子从 26–62px 外螺旋汇聚成对勾。"
  defaultChecked
/>`,
    props: [
      p('checked', 'boolean', '—', '受控状态', 'Controlled state'),
      p('defaultChecked', 'boolean', 'false', '初始状态', 'Initial state'),
      p('label', 'string', '—', '标签', 'Label'),
      p('description', 'string', '—', '说明', 'Description'),
      p('disabled', 'boolean', 'false', '禁用', 'Disabled'),
      p('onChange', '(checked: boolean) => void', '—', '变化回调', 'Change callback'),
    ],
    Demo: CheckboxDemo,
  },
  {
    slug: 'select',
    name: 'Select',
    zh: '粒子下拉选择',
    tagZh: 'DOM 采样面板开合 · 波浪高亮',
    tagEn: 'DOM-sampled floating panel',
    descZh:
      '下拉选择器。展开面板时会真实采样面板 DOM：边框轮廓粒子从锚点向上飞入、体素晶格与选项文字像素依次成形；选中某项时点击点迸发绿色粒子并触发扫描线。',
    descEn:
      'Select control. The floating panel samples its real DOM: rim particles fly in from the anchor, body lattice and option text pixels assemble; selecting flashes emerald particles at the click point and runs a laser scan.',
    code: `<Select
  label="渲染引擎"
  defaultValue="coalesce"
  options={[
    { value: 'coalesce', label: 'Centripetal Condensation', hint: '阻尼弹簧汇聚' },
    { value: 'orbit', label: 'Orbital Lattice', hint: '轨道晶格' },
  ]}
/>`,
    props: [
      p('options', 'SelectOption[]', '—', '选项：{ value, label, hint? }', 'Options: { value, label, hint? }'),
      p('value', 'string', '—', '受控值', 'Controlled value'),
      p('defaultValue', 'string', '—', '初始值', 'Initial value'),
      p('label', 'string', '—', '字段标签', 'Field label'),
      p('placeholder', 'string', '—', '占位文案', 'Placeholder'),
      p('onChange', '(value: string) => void', '—', '选择回调', 'Change callback'),
    ],
    Demo: SelectDemo,
  },
  {
    slug: 'button-group',
    name: 'Button Group',
    zh: '粒子按钮组',
    tagZh: '透镜指示器 + 弧线粒子迁移',
    tagEn: 'Lens indicator with arc particle migration',
    descZh:
      '分段按钮组。选中项由玻璃透镜包裹，切换时 36 个细粒子沿周界弧线从旧选项飞到新选项，新选项处迸发 22 个 burst 粒子并被竖直扫描线扫过。',
    descEn:
      'Segmented button group. A glass lens wraps the active item; switching sends 36 fine arc particles from the previous item to the new one, bursts 22 at its rim and runs a vertical laser scan.',
    code: `<ButtonGroup
  items={[
    { value: 'day', label: '日' },
    { value: 'week', label: '周' },
  ]}
  defaultValue="week"
/>`,
    props: [
      p('items', 'ButtonGroupItem[]', '—', '选项：{ value, label }', 'Items: { value, label }'),
      p('value', 'string', '—', '受控值', 'Controlled value'),
      p('defaultValue', 'string', '—', '初始值', 'Initial value'),
      p('onChange', '(value: string) => void', '—', '切换回调', 'Change callback'),
      p('onSelect', '(value: string) => void', '—', '选择回调', 'Select callback'),
    ],
    Demo: ButtonGroupDemo,
  },
  {
    slug: 'dropdown-menu',
    name: 'Dropdown Menu',
    zh: '粒子下拉菜单',
    tagZh: 'DOM 采样菜单面板 · 危险项红色消散',
    tagEn: 'DOM-sampled menu panel with danger tone',
    descZh:
      '下拉操作菜单。菜单面板开合沿用统一浮动面板粒子管线；点击危险项时面板以 rose 色粒子按点击点方向消散。',
    descEn:
      'Dropdown action menu built on the shared floating-panel particle pipeline; picking a danger item dissolves the panel in rose particles away from the click point.',
    code: `<DropdownMenu
  triggerLabel="项目操作"
  items={[
    { id: 'duplicate', label: '创建副本', shortcut: '⌘D' },
    { id: 'export', label: '导出代码', shortcut: '⌘E' },
    { divider: true },
    { id: 'delete', label: '删除项目', danger: true },
  ]}
  onSelect={(item) => console.log(item.id)}
/>`,
    props: [
      p('triggerLabel', 'string', '—', '触发器文案', 'Trigger label'),
      p('items', 'DropdownItem[]', '—', '项：{ id?, label?, divider?, danger?, shortcut? }', 'Items'),
      p('onSelect', '(item, e) => void', '—', '选择回调', 'Select callback'),
    ],
    Demo: DropdownDemo,
  },
  {
    slug: 'popover',
    name: 'Popover',
    zh: '粒子气泡',
    tagZh: '四向定位 · 锚点锥形飞入',
    tagEn: 'Four placements with anchored fly-in',
    descZh:
      '气泡卡片。支持 top / bottom / left / right 四个方向，面板粒子从触发器锚点沿锥形方向飞入汇聚，关闭时向点击点消散。',
    descEn:
      'Popover panel supporting top / bottom / left / right placements. Particles fly in from the trigger anchor cone and dissolve toward the click point on close.',
    code: `<Popover triggerLabel="查看渲染管线" title="Canvas 2D 粒子管线" placement="bottom">
  <p>48px 精灵缓存 → 3D 旋度场 → 透视投影。</p>
</Popover>`,
    props: [
      p('triggerLabel', 'string', '—', '触发器文案', 'Trigger label'),
      p('trigger', 'ReactNode', '—', '自定义触发器节点', 'Custom trigger node'),
      p('title', 'string', '—', '面板标题', 'Panel title'),
      p('placement', "'top' | 'bottom' | 'left' | 'right'", "'top'", '弹出方向', 'Placement'),
      p('children', 'ReactNode', '—', '面板正文', 'Panel content'),
    ],
    Demo: PopoverDemo,
  },
  {
    slug: 'menu',
    name: 'Menu',
    zh: '粒子导航菜单',
    tagZh: '轨道指示条粒子流',
    tagEn: 'Rail indicator with particle morph & shoot',
    descZh:
      '纵向导航菜单。高亮轨道随选中项滑动，切换时 44 个细弧线粒子从旧轨道沿贝塞尔路径流向新轨道，并向右喷射 20 个高速 shoot 粒子，同时横向扫描线扫过新选项并触发周界爆发。',
    descEn:
      'Vertical navigation menu. The highlight rail slides between items while 44 fine arc particles travel from the old rail to the new one, 20 shoot particles streak right, and a horizontal laser scan sweeps the new item with a perimeter burst.',
    code: `<Menu
  defaultValue="overview"
  items={[
    { value: 'overview', label: '总览', meta: '01' },
    { value: 'components', label: '组件库', meta: '22' },
  ]}
/>`,
    props: [
      p('items', 'MenuItem[]', '—', '项：{ value, label, meta? }', 'Items: { value, label, meta? }'),
      p('value', 'string', '—', '受控值', 'Controlled value'),
      p('defaultValue', 'string', '—', '初始值', 'Initial value'),
      p('onChange', '(value: string) => void', '—', '切换回调', 'Change callback'),
    ],
    Demo: MenuDemo,
  },
  {
    slug: 'search',
    name: 'Search',
    zh: '粒子搜索框',
    tagZh: '轨道星 · 粒子响应 · 文字粒子爆散',
    tagEn: 'Orbiting stars, pulse rings, text vapor',
    descZh:
      '搜索框。搜索图标外有两颗轨道星环绕；聚焦与输入触发框内扫描线及 48 个响应粒子；输入/清空时旧文字爆散成向上蒸发粒子；结果面板用浮动面板粒子动效。',
    descEn:
      'Search input. Two stars orbit the search icon; focus and typing emit pulse rings, an inner scan line and 48 reactive particles; editing vaporises the previous text; results use the shared floating-panel particle animation.',
    code: `<Search
  placeholder="搜索组件或引擎…"
  items={[
    { value: 'button', label: 'Particle Button', category: 'Action' },
    { value: 'dock', label: 'Particle Dock', category: 'Layout' },
  ]}
  onSelect={(item) => console.log(item)}
/>`,
    props: [
      p('items', 'SearchItem[]', '—', '候选项：{ value, label, category? }', 'Items'),
      p('value', 'string', '—', '受控值', 'Controlled value'),
      p('defaultValue', 'string', '—', '初始值', 'Initial value'),
      p('placeholder', 'string', '—', '占位文案', 'Placeholder'),
      p('onChange', '(value: string) => void', '—', '输入回调', 'Change callback'),
      p('onSelect', '(item: SearchItem) => void', '—', '选中回调', 'Select callback'),
    ],
    Demo: SearchDemo,
  },
  {
    slug: 'input',
    name: 'Input',
    zh: '粒子输入框',
    tagZh: '状态扫描 · 彗星轨道 · 文字蒸发',
    tagEn: 'State scan, comet orbit, text vapor',
    descZh:
      '文本输入框。聚焦时周界出现彗星尾迹轨道流；输入时 16 个 forge 粒子向光标汇聚，删除时旧字符粒子向上蒸发；校验成功/失败分别以 emerald / rose 触发扫描线与四角爆散，错误时 shake。',
    descEn:
      'Text field. Focus starts a comet-tail orbit along the perimeter; typing sends 16 forge particles toward the caret while deleting vaporises old characters; success / error states run emerald / rose scans and corner bursts, and errors shake the field.',
    code: `<Input
  label="工作邮箱"
  hint="用于接收部署通知"
  placeholder="you@company.com"
  clearable
  state={valid ? 'success' : 'error'}
  feedback={valid ? '邮箱格式正确' : '请输入有效的邮箱地址'}
/>`,
    props: [
      p('label', 'string', '—', '字段标签', 'Field label'),
      p('placeholder', 'string', '—', '占位文案', 'Placeholder'),
      p('hint', 'string', '—', '标签旁的提示', 'Hint beside the label'),
      p('feedback', 'string', '—', '底部反馈文案', 'Feedback text below'),
      p('state', "'idle' | 'success' | 'error'", "'idle'", '校验状态', 'Validation state'),
      p('clearable', 'boolean', 'false', '非空时显示清除按钮', 'Show clear button when non-empty'),
      p('disabled', 'boolean', 'false', '禁用', 'Disabled'),
      p('onChange', '(value: string) => void', '—', '值变化回调', 'Change callback'),
    ],
    Demo: InputDemo,
  },
  {
    slug: 'dialog',
    name: 'Dialog',
    zh: '粒子对话框',
    tagZh: '遮罩 + DOM 采样量子面板',
    tagEn: 'Scrim with DOM-sampled floating panel',
    descZh:
      '模态对话框。挂载到 body 的遮罩层上呈现玻璃面板：打开时面板的边框、体素晶格、标题与正文文字全部由粒子飞入汇聚，关闭时按点击位置方向消散。',
    descEn:
      'Modal dialog rendered on a body portal. The glass panel’s rim, body lattice, title and body text all coalesce from particles on open and dissolve away from the click point on close.',
    code: `const [open, setOpen] = useState(false);

<Button onClick={() => setOpen(true)}>打开 Dialog</Button>
<Dialog
  open={open}
  onOpenChange={setOpen}
  kicker="DEPLOY"
  title="确认发布到生产环境？"
  footer={<Button tone="emerald" onClick={close}>确认发布</Button>}
>
  <p>Panel body…</p>
</Dialog>`,
    props: [
      p('open', 'boolean', '—', '是否打开（受控）', 'Controlled open state'),
      p('onOpenChange', '(open: boolean) => void', '—', '遮罩点击 / Esc 关闭回调', 'Close request callback'),
      p('title', 'string', '—', '标题', 'Title'),
      p('kicker', 'string', '—', '标题上方小标', 'Kicker above title'),
      p('footer', 'ReactNode', '—', '底部操作区', 'Footer actions'),
    ],
    Demo: DialogDemo,
  },
  {
    slug: 'accordion',
    name: 'Accordion',
    zh: '粒子手风琴',
    tagZh: '展开喷发 / 收起吸附',
    tagEn: 'Expand burst / collapse suction',
    descZh:
      '折叠面板。展开时从分隔缝向下喷发 110 个细粒子并扩散，同时扫过水平光带与下扫激光；收起时 88 个 violet 粒子被吸回缝隙。',
    descEn:
      'Accordion. Expanding bursts 110 fine particles downward from the seam with a horizontal light band and downward scan; collapsing sucks 88 violet particles back into the seam.',
    code: `<Accordion
  defaultOpen="engine"
  items={[
    { value: 'engine', title: '粒子引擎是怎么工作的？', content: '…' },
    { value: 'dom', title: '面板为什么能还原 DOM？', content: '…' },
  ]}
/>`,
    props: [
      p('items', 'AccordionItem[]', '—', '项：{ value, title, content }', 'Items: { value, title, content }'),
      p('defaultOpen', 'string', '—', '默认展开项 value', 'Initially open item value'),
    ],
    Demo: AccordionDemo,
  },
  {
    slug: 'toast',
    name: 'Toast',
    zh: '粒子通知',
    tagZh: '屏幕边缘汇聚成形 + 常驻周界余烬',
    tagEn: 'Edge-assembling particles with persistent rim embers',
    descZh:
      '全局通知。每条通知弹出时由四层采样粒子（周界轮廓、内部晶格、图标环、文字像素）从屏幕边缘方向经贝塞尔曲线汇聚成形；常驻周界余烬粒子环绕，底部进度条倒计时，悬停即暂停进度与自动关闭计时，关闭或超时后粒子飘散。',
    descEn:
      'Global notifications. Each toast assembles from four sampled particle layers (rim, lattice, icon ring, text pixels) arriving along Bézier curves from the viewport edge with an impact shockwave, keeps perimeter embers orbiting, and runs a progress bar that pauses on hover together with the auto-dismiss timer; dismissing scatters particles with a shockwave.',
    code: `import { toast, ToastContainer, dismissToast } from 'prismote-ui';

// 在应用根部挂载一次
<ToastContainer />

toast({
  tone: 'success',
  title: '部署成功',
  message: '点击右上角可关闭',
  position: 'top-right',
  duration: 4200,
  action: { label: '查看', onClick: () => {} },
});`,
    props: [
      p('toast(opts)', 'ToastOptions | string', '—', '推送一条通知：tone / title / message / action / duration / position / closable', 'Push a toast'),
      p('dismissToast(id, origin?)', '(id, origin?) => void', '—', '手动关闭并指定粒子消散原点', 'Dismiss with an optional dissolve origin'),
      p('updateToast(id, patch)', '(id, patch) => void', '—', '更新内容并重新入场', 'Patch and re-enter'),
      p('ToastContainer', 'React.FC', '—', '挂载在应用根部一次', 'Mount once at app root'),
    ],
    Demo: ToastDemo,
  },
  {
    slug: 'date-reel',
    name: 'Date Reel',
    zh: '粒子日期转轮',
    tagZh: '四列滚动转轮 + 周界轨道流',
    tagEn: 'Four-column reel with perimeter orbiters',
    descZh:
      '日期时间选择转轮。月/日/年/时四列带 ±2 距离衰减，支持点击、滚轮与上下方向键；变更时在列位置爆发 44 粒（点击弹跳另有 28 粒）；预设按钮会采样旧摘要文字像素、使其蒸发并触发竖直扫描与 warp 加速；常驻 48 颗周界轨道粒子（含彗星拖尾）。',
    descEn:
      'Date/time reel with month, day, year and hour columns rendered with ±2 distance falloff, supporting click, wheel and arrow keys. Changes emit a 44-particle burst at the column (28 extra on click); presets vaporise the previous summary text, run vertical scan lines and a warp flash; 48 orbiters with comet trails circle the frame.',
    code: `import { DateReel } from 'prismote-ui';

<DateReel />`,
    props: [
      p('isZh', 'boolean', 'true', '是否显示中文标签 / 预设', 'Chinese labels and presets'),
    ],
    Demo: DateReelDemo,
  },
  {
    slug: 'dock',
    name: 'Dock',
    zh: '粒子任务 Dock',
    tagZh: '全屏粒子吸收流 + 任务面板',
    tagEn: 'Full-screen absorption stream with task panel',
    descZh:
      '任务中心 Dock。可通过 ref.absorb(el, item?) 把任意 DOM 节点采样成粒子流，经贝塞尔曲线吸入触发器并转化为任务项；面板开合同样是 DOM 采样浮动面板，支持移除单项与清空。',
    descEn:
      'Task-center dock. ref.absorb(el, item?) samples any DOM node into a Bézier stream that is sucked into the trigger and delivered as a task item; the panel opens with the shared floating-panel animation and supports removal and clearing.',
    code: `const dockRef = useRef<DockHandle>(null);

<Dock
  ref={dockRef}
  label="任务中心"
  panelTitle="任务队列"
  clearLabel="清空"
  placement="bottom"
  tone="sky"
/>

// 吸收任意 DOM 节点
await dockRef.current?.absorb(cardEl, { id: 'task-1', title: '吸收源卡片', status: '待处理' });`,
    props: [
      p('label', 'string', "'任务中心'", '触发器文案', 'Trigger label'),
      p('panelTitle', 'string', '—', '面板标题', 'Panel title'),
      p('clearLabel', 'string', "'清空'", '清空按钮文案', 'Clear button label'),
      p('emptyText', 'string', '—', '空状态文案', 'Empty state text'),
      p('tone', 'string', "'sky'", '色调（amber 会映射为 chrome）', 'Tone'),
      p('placement', "'bottom' | 'top'", "'bottom'", '面板弹出方向与偏移方向', 'Placement'),
      p('ref.absorb(el, item?, opts?)', '(el, item?, opts?) => Promise<void>', '—', '吸收节点：opts { tone, duration, hideSource, restoreSourceDelay }', 'Absorb a DOM node'),
      p('onAbsorbed / onRemove / onClear', 'callbacks', '—', '队列事件', 'Queue callbacks'),
    ],
    Demo: DockDemo,
  },
  {
    slug: 'theme-toggle',
    name: 'Theme Toggle',
    zh: '粒子主题切换',
    tagZh: '深空黑 / 陶瓷白 · 轨道星按钮',
    tagEn: 'Obsidian / Ceramic toggle with orbiting stars',
    descZh:
      '主题切换按钮。悬停时点亮光晕高光、图标周围两颗环绕轨道星与周界粒子爆发；常驻 30 个周界余烬（每 3 个带彗星尾迹）环绕按钮；点击后从按钮中心发起全屏粒子扫光并在波前处翻转主题。',
    descEn:
      'Theme toggle. Hover lights up the halo glow, two orbiting stars around the glyph and a perimeter burst; 30 perimeter embers (every third with a comet trail) circulate the button; clicking launches a full-screen particle sweep from the button center and flips the theme at the wavefront.',
    code: `<ThemeToggle />
<ThemeToggle showLabel />
// 全局只需挂载一次扫光层
<ThemeSweepOverlay />`,
    props: [
      p('showLabel', 'boolean', 'false', '是否显示主题名称胶囊', 'Show label pill'),
      p('darkLabel', 'string', "'深空黑'", '深色主题显示文案', 'Dark theme label'),
      p('lightLabel', 'string', "'陶瓷白'", '浅色主题显示文案', 'Light theme label'),
    ],
    Demo: ThemeToggleDemo,
  },
  {
    slug: 'sweep',
    name: 'Theme Sweep',
    zh: '全屏粒子扫光',
    tagZh: '2300 粒子的径向波前',
    tagEn: 'Radial wavefront of 2300 particles',
    descZh:
      '全屏粒子波前覆盖层。2300 个 orb / star / bokeh 粒子沿径向加速扩散（约 22% 聚集在原点形成爆发核心），叠加 HDR 加色与棱彩色散拖尾，约 1.18s 完成；可单独触发动效，也由主题切换驱动，并自动遵循 reduced-motion。',
    descEn:
      'Full-screen particle wavefront overlay. 2300 orb / star / bokeh particles accelerate radially, with ~22% clustered around the origin as a burst core, layered with HDR additive blending and prism streak trails over ~1.18s; can be triggered standalone or driven by theme switching, and respects reduced motion.',
    code: `import { triggerSweep, ThemeSweepOverlay } from 'prismote-ui';

// 挂载一次
<ThemeSweepOverlay />

// 从任意位置触发
triggerSweep({ x: e.clientX, y: e.clientY, direction: 'radial' });`,
    props: [
      p('triggerSweep(opts)', '(opts: SweepOptions) => void', '—', 'opts: x, y, direction, colors, duration, driveMask, onReveal', 'Run a standalone sweep'),
      p('sweepTo(origin, next, commit)', '(origin, theme, commit) => void', '—', '切换主题：view transition + 粒子扫光，波前回调 commit', 'Toggle theme with sweep'),
      p('direction', "'radial' | 'top' | 'bottom' | 'left' | 'right'", "'radial'", '扫光方向', 'Direction'),
    ],
    Demo: SweepDemo,
  },
];

export const CATALOG: CatalogEntry[] = BASE;

export function findEntry(slug: string): CatalogEntry | undefined {
  return CATALOG.find((c) => c.slug === slug);
}

export const SITE_EXTRAS = { ToastContainer };
