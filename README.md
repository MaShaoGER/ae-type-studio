# Type Studio · AE 2026 高清字体选择面板

专为 **Adobe After Effects 2026 (`26.0`, 兼容 `24.0+`)** 打造的高清晰度字体浏览器 CEP 扩展，支持 **macOS + Windows** 双端，采用 Linear / Raycast 极简精密暗黑工业风设计。

## 核心特性
- **清晰度拉满**：`18px ~ 96px` 无极字号滑块、`暗灰 / 纯黑 / 亮白` 三档卡片对比度底色、单列 / 双列网格切换。
- **严格等高与弱化常驻信息**：单行横向微滑预览不跳行；字体名与星标弱化常驻，字重切换、标签与可变字体按钮悬停浮现。
- **AE 2026 原生字库直连**：通过 `app.fonts.allFonts` 直接读取系统字体、Adobe Fonts 云字体及 `designAxesData` 可变字体轴（支持通过 Text Animator 实时调节 `Weight` / `Width` / `Slant`）。
- **智能缺字检测与拼音首字母搜字**：离屏 Canvas 实时识别缺字（豆腐块）并支持一键隐藏；支持中文名、英文名、PostScript 名与中文拼音首字母检索（如输入 `pf`、`sy`）。
- **多图层批量换字与撤销保护**：选中 AE 合成中单个或多个文字图层点击一键换字，完整包裹 `app.beginUndoGroup()`，支持一键撤回。

## 项目结构
```text
├── CSXS/manifest.xml        # Adobe CEP 扩展清单 (AEFT 24.0+ / CSXS 12.0)
├── host/index.jsx           # AE ExtendScript ES3 宿主脚本 (app.fonts 接口)
├── client/                  # 前端面板（同时支持 AE CEP 与浏览器独立预览）
│   ├── index.html
│   ├── css/panel.css
│   └── js/
│       ├── mockFonts.js     # 网页预览演示字库
│       ├── glyphChecker.js  # Canvas 缺字检测 + 拼音首字母匹配
│       ├── aeBridge.js      # CEP / 网页双模式通信适配与 @font-face 按需加载
│       └── app.js           # 面板状态管理与交互逻辑
├── scripts/                 # Mac / Windows 免管理员一键安装与卸载脚本
└── .debug                   # CEP 远程调试配置 (端口 8092)
```

## 安装到 After Effects 2026

### macOS
运行安装脚本（或直接双击 `scripts/install-mac.command`）：
```bash
bash scripts/install-mac.sh
```
卸载命令：`bash scripts/uninstall-mac.sh`

### Windows (Win 10 / Win 11)
直接双击运行 `scripts/install-win.bat`（无需管理员权限，自动配置 `HKCU` 调试键值并将扩展文件同步到 `%APPDATA%\Adobe\CEP\extensions\com.typestudio.aefonts`）。
卸载：双击运行 `scripts/uninstall-win.bat`。

安装完成后**重启 After Effects 2026**，在顶部菜单打开：
`窗口 (Window) -> 扩展 (Extensions) -> Type Studio · 字体面板`

## 浏览器独立预览 / 联调
```bash
python3 -m http.server 8765 --bind 127.0.0.1
```
- 网页预览模式：`http://127.0.0.1:8765/client/index.html`
- 模拟 CEP 宿主模式：`http://127.0.0.1:8765/client/index.html?mock_cep=1`
