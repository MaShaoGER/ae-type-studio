#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
EXT_DIR="$HOME/Library/Application Support/Adobe/CEP/extensions"
TARGET_LINK="$EXT_DIR/com.typestudio.aefonts"

echo "正在为 macOS 配置 AE 2026 CEP 调试权限..."
defaults write com.adobe.CSXS.11 PlayerDebugMode 1
defaults write com.adobe.CSXS.12 PlayerDebugMode 1

mkdir -p "$EXT_DIR"

if [ -L "$TARGET_LINK" ] || [ -e "$TARGET_LINK" ]; then
  rm -rf "$TARGET_LINK"
fi

ln -s "$PROJECT_ROOT" "$TARGET_LINK"

echo "✅ 安装完成！"
echo "   扩展目录已链接至: $TARGET_LINK"
echo ""
echo "下一步："
echo "1. 完全退出并重新打开 Adobe After Effects 2026；"
echo "2. 在顶部菜单点击：窗口 (Window) -> 扩展 (Extensions) -> Type Studio · 字体面板。"
