# electron-dod M4 UI 基线实现计划

日期：2026-09-10  
对应规格：`docs/superpowers/specs/2026-09-10-m4-ui-foundation-design.md`  
范围：`electron-dod` 当前渲染层 UI 基线改造与首轮桌宠风格落地

## 1. 实施目标与边界

### 实施目标

1. 在现有样式体系上建立 M4 的“奶糖治愈”视觉基线，而不是只做浅色化换皮。
2. 让 `pet` 页从“透明舞台 + 深色提示条”升级为“有承托感的桌宠陪伴场景”。
3. 让 `settings` 页从“深色工具面板”升级为“桌宠语境下的轻量设置中心”。
4. 把颜色、圆角、描边、阴影、按钮、状态 chip、反馈、分组容器、气泡过渡统一为一套语义。
5. 保持当前 React 状态流、IPC 调用、配置读写、日志和台词包逻辑不变。

### 实施边界

- 不改 `window.api` 结构，不改 `config / quotePack / log / petWindow` 接口。
- 不改 `PetStage` 事件协议，不改 `InteractionEvent` 触发逻辑。
- 不引入新的样式方案，继续沿用 `base.css + main.css + 页面 className`。
- 不新增组件库或跨项目抽象。
- 本轮只在现有文件内落地，不虚构新的业务文件。

## 2. 现状锚点

当前 `PetWindowPage.tsx` 的结构很轻：

```tsx
<div className="pet-root">
  <PetStage scale={config.petScale} onEvent={handlePetEvent} />
  <Bubble text={bubbleText} visible={bubbleVisible} />
</div>
```

当前 `SettingsPage.tsx` 已具备稳定分区，但表达仍偏深色通用面板：

```tsx
<section className="settings-panel settings-panel--wide">
  <header className="settings-header settings-header--compact">...</header>
  <section className="summary-card summary-card--compact">...</section>
  <div className="settings-layout">
    <nav className="settings-nav">...</nav>
    <section className="settings-content">...</section>
  </div>
</section>
```

当前可继续沿用的样式语义包括：

- `pet-root`
- `pet-bubble`
- `settings-panel`
- `settings-header`
- `summary-card`
- `settings-group`
- `settings-nav-item`
- `meta-chip`
- `ghost-button`
- `segmented-group`
- `dropzone`
- `pack-row`

因此，本轮最稳妥的策略不是推翻结构，而是补 token、收敛类语义、少量增加包装层，并统一状态表现。

## 3. 分阶段实施

### 阶段 1：建立 M4 视觉基线

目标：

- 建立颜色、层级、圆角、阴影、过渡时长等基础 token。
- 统一按钮、chip、卡片、反馈等基础语义。
- 将设置页从“厚重深色后台”切回轻柔浅色基底。

涉及文件：

- `src/renderer/src/assets/base.css`
- `src/renderer/src/assets/main.css`

具体改动点：

- 在 `base.css` 的 `:root` 中新增 M4 语义 token，保留现有 `--ev-*` 变量兼容。
- 建议补充：
  - `--m4-bg-canvas`
  - `--m4-bg-panel`
  - `--m4-bg-card`
  - `--m4-bg-chip`
  - `--m4-text-primary`
  - `--m4-text-secondary`
  - `--m4-accent-mint`
  - `--m4-accent-sky`
  - `--m4-accent-warm`
  - `--m4-border-soft`
  - `--m4-shadow-soft`
  - `--m4-radius-sm/md/lg/xl/pill`
- 在 `main.css` 中重写 `body` 的背景策略，让设置页使用柔和浅色渐变或浅雾底。
- 保留 `body.pet-mode` 的透明背景，不能影响桌宠窗口。
- 调整 `code` 的背景与描边，使其在浅色体系下仍清晰但不突兀。
- 重做以下基础类的默认、hover、active、disabled、focus-visible 规则：
  - `ghost-button`
  - `segmented-group button`
  - `settings-nav-item`
  - `meta-chip`

阶段完成标准：

- 主要视觉调性已从深色后台切换到奶糖治愈风。
- 容器、按钮、chip 开始形成统一语言。

### 阶段 2：桌宠主界面落地

目标：

- 让桌宠舞台有被轻轻托住的感觉。
- 让气泡像桌宠在说话，而不是系统通知条。
- 保持拖拽、缩放、点击、安静模式等逻辑不变。

涉及文件：

- `src/renderer/src/pages/pet/PetWindowPage.tsx`
- `src/renderer/src/assets/main.css`

具体改动点：

- 保留 `config`、`showBubbleText`、`handlePetEvent` 等全部逻辑。
- 在 `PetWindowPage.tsx` 内增加最小必要的场景语义层，例如：
  - `pet-scene`
  - `pet-stage-shell`
  - `pet-bubble-layer`
- 推荐结构：

```tsx
<div className="pet-root">
  <div className="pet-scene">
    <div className="pet-stage-shell">
      <PetStage scale={config.petScale} onEvent={handlePetEvent} />
    </div>
    <div className="pet-bubble-layer">
      <Bubble text={bubbleText} visible={bubbleVisible} />
    </div>
  </div>
</div>
```

- 在 `main.css` 中：
  - 为 `pet-root` 增加轻承托氛围。
  - 为 `pet-stage-shell` 提供底座光晕或柔雾承托。
  - 重做 `pet-bubble`：浅色底、大圆角、短尾巴、轻描边、轻阴影。
  - 修正当前 `white-space: nowrap`，改为支持多行与最大宽度。
- 所有装饰层必须 `pointer-events: none`，避免阻挡 `PetStage` 交互。

阶段完成标准：

- 角色视觉上已经“落地”。
- 气泡与角色关系更紧，不再像底部通知条。

### 阶段 3：设置页 M4 化

目标：

- 在不改现有功能逻辑的前提下，把设置页统一为桌宠轻量设置中心。
- 区分导航、分段控件、动作按钮这三类控件语义。

涉及文件：

- `src/renderer/src/pages/settings/SettingsPage.tsx`
- `src/renderer/src/assets/main.css`

具体改动点：

- 保留所有 `useState/useEffect`、IPC 调用函数、分区条件渲染不变。
- 优先去掉非必要内联样式，将以下内容收敛为类名：
  - `action-row` 的 `gap + wrap`
  - 台词包右侧 chip 的 `marginLeft: 'auto'`
  - 台词包列表 `ul` 的 `marginTop`
  - `pack-row` 内容区的 `minWidth: 0`
  - `pack.id` 一行的 `margin + opacity`
- 建议新增或收敛的语义类：
  - `action-row--wrap`
  - `action-row-meta`
  - `pack-list`
  - `pack-row-body`
  - `pack-row-id`
- 在 `main.css` 中重点重做：
  - `settings-panel`
  - `settings-header`
  - `settings-kicker`
  - `summary-card`
  - `settings-nav`
  - `settings-nav-item`
  - `settings-group`
  - `field`
  - `field-checkbox`
  - `segmented-group button`
  - `ghost-button`
  - `dropzone`
  - `pack-row`
  - `feedback`
  - `pet-hint`
  - `pet-log-empty`

关键要求：

- `settings-nav-item` 更像软 tab 或胶囊导航。
- `segmented-group button` 更像成组选择器。
- `ghost-button` 更像轻量操作按钮。
- 三者不能继续长得几乎一样。

阶段完成标准：

- 设置页已进入和桌宠页同一视觉体系。
- 功能密度不同的区域仍然清晰。

### 阶段 4：统一收口与样式去重

目标：

- 合并重复样式和临时表达。
- 用 token 替换残留硬编码颜色。
- 统一所有关键控件状态矩阵。

涉及文件：

- `src/renderer/src/assets/main.css`
- 必要时少量回调：
  - `src/renderer/src/pages/pet/PetWindowPage.tsx`
  - `src/renderer/src/pages/settings/SettingsPage.tsx`

具体改动点：

- 清理残留的深色 RGBA 和重复阴影、描边定义。
- 补齐以下控件的状态矩阵：
  - `ghost-button`
  - `settings-nav-item`
  - `segmented-group button`
  - `select`
  - `input[type='range']`
  - `input[type='checkbox']`
- 检查 `summary-card`、`settings-group`、`dropzone`、`pack-row` 是否存在可以合并的共享规则。
- 回看 `pet` 与 `settings` 是否真正共用一套视觉语言。

阶段完成标准：

- 新增一个设置分组时，能够直接复用现有语义类。
- `pet` 和 `settings` 看起来属于同一产品世界。

## 4. 风险控制

### 风险 1：视觉升级退化成“简单改色”

控制方式：

- 阶段 1 必须先建立 token、卡片、按钮、chip、feedback 基线。
- 不能只把深色背景改浅，而保留旧的层级与触感。

### 风险 2：全局 CSS 误伤现有行为

控制方式：

- 新规则尽量限定在 `.pet-*`、`.settings-*`、`.meta-chip`、`.ghost-button` 等语义前缀下。
- 避免在裸 `button`、`input`、`select` 上直接覆盖重样式。

### 风险 3：桌宠装饰层阻挡交互

控制方式：

- 所有承托层、光晕层、气泡层都使用 `pointer-events: none`。
- `PetStage` 所在容器保持交互优先级。

### 风险 4：长台词导致气泡溢出

控制方式：

- `pet-bubble` 使用 `max-width + white-space: normal + overflow-wrap`。
- 气泡动画只做轻淡入和轻上浮，不做夸张缩放。

### 风险 5：设置页控件状态不统一

控制方式：

- 阶段 4 统一检查 default / hover / active / disabled / focus-visible。
- 业务忙碌态仍由现有状态驱动，样式只做表达。

## 5. 验证步骤

以下命令以 `package.json` 现有脚本为准。

### 静态验证

1. 执行：

```bash
pnpm typecheck
```

目标：

- JSX 结构调整后类型仍正确。
- 新增类名或包装层不会引入 TS/React 错误。

2. 执行：

```bash
pnpm lint
```

目标：

- 类名调整与内联样式清理后不引入 ESLint 问题。

### 运行验证

3. 执行：

```bash
pnpm dev
```

观察点：

#### pet 页

- 桌宠窗口仍可正常显示，背景保持透明。
- 拖拽、点击、缩放仍可用。
- 气泡位置稳定，不再像底部通知条。
- 长台词不会横向溢出。
- 安静模式和关闭气泡提示后，气泡逻辑仍正确。

#### settings 页

- 顶部状态区、导航、分组、按钮、chip 进入统一视觉体系。
- `ghost-button`、`segmented-group button`、`settings-nav-item` 三类控件可区分。
- `dropzone` 的 idle / active 状态清晰。
- `quotes`、`logs`、`about` 等区域不会因为统一样式而失去层次。
- 小屏下单列布局、复选项纵向排列、台词包操作换行仍正常。

#### 视觉验收

- 整体应是“奶糖治愈”，而不是“浅色后台”。
- 阴影应短、软、轻。
- 气泡、按钮、chip、卡片要像同一家族。

## 6. 推荐实施顺序

1. 先改 `src/renderer/src/assets/base.css`
   定义 M4 token，锁定颜色、圆角、阴影、文本层级。

2. 再改 `src/renderer/src/assets/main.css`
   先收敛全局基础层、容器、按钮、chip、反馈基线。

3. 再改 `src/renderer/src/pages/pet/PetWindowPage.tsx`
   只增加最小必要场景层 className。

4. 回到 `src/renderer/src/assets/main.css`
   完成 `pet-root`、`pet-stage-shell`、`pet-bubble` 的 M4 化。

5. 再改 `src/renderer/src/pages/settings/SettingsPage.tsx`
   优先清理内联样式，补充语义类名。

6. 再回到 `src/renderer/src/assets/main.css`
   完成 settings 页的导航、面板、控件、dropzone、pack-row 收口。

7. 最后统一复查与验证
   依次执行：
   - `pnpm typecheck`
   - `pnpm lint`
   - `pnpm dev`

## 7. 结论

这份实现计划的核心不是“一次把页面改漂亮”，而是：

`先建立稳定的桌宠 UI 基线，再按阶段把角色感、设置页和整体一致性依次落地`

按这份计划推进，可以在不触碰核心业务逻辑的前提下，较低风险地完成 M4 的首轮 UI 改造，并为后续继续补卡片、快捷面板和更细的设置项保留稳定扩展基础。
