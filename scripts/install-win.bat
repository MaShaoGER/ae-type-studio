@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul

set "SCRIPT_DIR=%~dp0"
for %%I in ("%SCRIPT_DIR%..") do set "PROJECT_ROOT=%%~fI"
set "EXT_DIR=%APPDATA%\Adobe\CEP\extensions"
set "TARGET_DIR=%EXT_DIR%\com.typestudio.aefonts"

echo 正在为 Windows 配置 AE 2026 CEP 调试模式（无需管理员权限）...
reg add "HKCU\Software\Adobe\CSXS.11" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul
reg add "HKCU\Software\Adobe\CSXS.12" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul

if not exist "%EXT_DIR%" mkdir "%EXT_DIR%"
if not exist "%TARGET_DIR%" mkdir "%TARGET_DIR%"

echo 正在同步扩展文件到: "%TARGET_DIR%"
robocopy "%PROJECT_ROOT%\CSXS" "%TARGET_DIR%\CSXS" /MIR /NFL /NDL /NJH /NJS >nul
robocopy "%PROJECT_ROOT%\client" "%TARGET_DIR%\client" /MIR /NFL /NDL /NJH /NJS >nul
robocopy "%PROJECT_ROOT%\host" "%TARGET_DIR%\host" /MIR /NFL /NDL /NJH /NJS >nul
if exist "%PROJECT_ROOT%\.debug" copy /Y "%PROJECT_ROOT%\.debug" "%TARGET_DIR%\.debug" >nul

echo.
echo [完成] Type Studio 字体面板已安装到 After Effects CEP 目录！
echo 下一步：
echo 1. 完全退出并重新打开 Adobe After Effects 2026；
echo 2. 顶部菜单点击：窗口 (Window) -^> 扩展 (Extensions) -^> Type Studio · 字体面板。
echo.
pause
