@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
cd /d "%~dp0"
Title 整合 GitLab 全部节点配置

echo 正在从 GitLab 拉取并合并节点的最新配置...

:: 直接调用同目录下的 PowerShell 脚本
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0merge_config.ps1"

if exist "config.yaml" (
    echo.
    echo [成功] 整合完毕！配置文件已生成：%~dp0config.yaml
) else (
    echo.
    echo [错误] 未能生成合并后的配置文件，请检查网络或代理是否能访问 GitLab。
)

pause
exit