#!/usr/bin/env bash
set -euo pipefail

TARGET_LINK="$HOME/Library/Application Support/Adobe/CEP/extensions/com.typestudio.aefonts"

if [ -L "$TARGET_LINK" ] || [ -e "$TARGET_LINK" ]; then
  rm -rf "$TARGET_LINK"
  echo "✅ 已卸载扩展链接: $TARGET_LINK"
else
  echo "未发现已安装的扩展: $TARGET_LINK"
fi
