@echo off
chcp 65001 >nul

set "TARGET_DIR=%APPDATA%\Adobe\CEP\extensions\com.typestudio.aefonts"
if exist "%TARGET_DIR%" (
  rmdir /S /Q "%TARGET_DIR%"
  echo [完成] 已卸载扩展目录: "%TARGET_DIR%"
) else (
  echo 未发现已安装的扩展目录: "%TARGET_DIR%"
)
pause
