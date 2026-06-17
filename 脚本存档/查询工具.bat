@echo off
title Skill Group Query
cd /d C:\Users\Administrator\Desktop
D:\node.exe "技能组查询工具.js" 2>sg_err.txt
if %errorlevel% neq 0 (
    echo ERROR - see sg_err.txt on Desktop
    type sg_err.txt
)
pause
