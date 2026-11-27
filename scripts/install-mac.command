#!/usr/bin/env bash
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
bash "$SCRIPT_DIR/install-mac.sh"
echo ""
read -r -p "按回车键关闭此窗口..."
