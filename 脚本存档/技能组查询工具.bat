@echo off
title 技能组查询工具
cd /d "C:\Users\Administrator\Desktop"
echo 正在启动...
echo.
D:\node.exe "技能组查询工具.js" 2>"C:\Users\Administrator\Desktop\error_log.txt"
if errorlevel 1 (
    echo 运行出错！错误已写入 error_log.txt
    type "C:\Users\Administrator\Desktop\error_log.txt"
)
pause
