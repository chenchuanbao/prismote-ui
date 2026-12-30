# Prismote UI

**Prism（光谱）+ Mote（微粒）** —— 面向 React 的原生 Canvas 2D 粒子 UI 组件库。

收录 **23 个核心组件**，覆盖基础操作、表单输入、弹层导航、容器反馈与主题切换。全部粒子动效由自研 **Nova 引擎** 实时合成，零动画依赖（不使用 GSAP / Three.js / Lottie），仅依赖 `lucide-react` 图标。

- 在线预览：https://chenchuanbao.github.io/prismote-ui/
- GitHub：https://github.com/chenchuanbao/prismote-ui
- 许可证：MIT

## 组件一览

| 分类 | 组件 |
| --- | --- |
| 基础操作 | `Button` `ActionButton` `Tabs` `Badge` `SlideToConfirm` |
| 表单输入 | `Slider` `Switch` `Checkbox` `Select` `ButtonGroup` `Search` `Input` `DateReel` |
| 弹层导航 | `DropdownMenu` `Popover` `Menu` `Dialog` `Accordion` |
| 容器与反馈 | `Card` `Dock` `Toast` |
| 主题 | `ThemeToggle` `ThemeSweepOverlay` |

每个组件在文档站都提供真实可交互的 Live Preview、用法代码、Props API 表，并支持中 / 英切换。

## 本地运行文档站

```bash
npm install
npm run dev          # http://127.0.0.1:5288
npm run build        # 类型检查 + 构建文档站到 dist/
```

无头 Chrome 验收脚本（加载 23 个路由、截图、执行 18 项交互探针）：

```bash
node scripts/verify.mjs    # 报告与截图输出到 preview/v2/
```

## 在 React 项目中使用

当前可直接从 GitHub 安装（安装时会自动执行库构建）：

```bash
npm install github:chenchuanbao/prismote-ui
```

```tsx
import {
  ThemeSweepOverlay,
  ThemeToggle,
  ToastContainer,
  Button,
  toast,
  commitTheme,
} from 'prismote-ui';
import 'prismote-ui/style.css';

commitTheme('dark'); // 写入 localStorage['pu-theme']

export default function App() {
  return (
    <>
      <ThemeSweepOverlay />   {/* 全屏扫光 / 主题切换画布，根部挂一次 */}
      <ToastContainer />      {/* Toast 惰性容器，根部挂一次 */}
      <ThemeToggle />
      <Button variant="magnetic" tone="sky" onClick={() => toast.success('已发布')}>
        发布
      </Button>
    </>
  );
}
```

本地构建库产物：

```bash
npm run build:lib    # 输出 ESM、样式与类型到 dist-lib/
npm pack             # 生成可安装的 prismote-ui-1.0.0.tgz
```

## 核心结构

- `src/lib/core/tones.ts`：调色板 `TONES` 与颜色工具
- `src/lib/core/engine.ts`：Nova 粒子引擎（`FxRuntime`、`createViewportCanvas`、粒子池、sprite 缓存、HDR 加色与棱彩拖尾）
- `src/lib/core/sampler.ts`：DOM 三层采样（轮廓 / 文本 / 晶格）与几何采样
- `src/lib/core/float.ts`：`floatIn` / `floatOut` 浮动面板粒子入场与消散
- `src/lib/core/sweep.ts`：全屏波前扫光与主题切换
- `src/lib/hooks/`：`useFx`、`useFloatingPanel`、`useParticleTheme`
- `src/lib/components/`：23 个组件实现，统一从 `src/lib/index.ts` 导出
- `src/lib/styles/`：组件样式与主题变量（Obsidian Dark / Ceramic Light）
- `src/site/`：文档平台（`#/` 与 `#/ui/<slug>` 哈希路由）
- `scripts/verify.mjs`：无头 Chrome 验收脚本

## 实现说明

- 净室原创实现：粒子内核、DOM 采样、样式与主题扫光均为独立编写，不包含参考站构建产物或源码片段。
- 组件类名前缀 `pn-*`，CSS 变量前缀 `--pn-*`，文档站类名前缀 `pui-*`。
- 支持 `data-pui-theme="dark" | "light"` 双主题与 `prefers-reduced-motion`。
- 当前版本不包含 Pro 功能。

## License

MIT © 2026 [chenchuanbao](https://github.com/chenchuanbao)