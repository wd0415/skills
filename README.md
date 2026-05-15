# Claude Code Skills

我的 Claude Code skill 仓库。

## 当前 skill

| Skill | 简介 |
|---|---|
| [scaffolding-expo-rn-app](./skills/scaffolding-expo-rn-app/SKILL.md) | 快速搭建一个 Expo + React Native + TypeScript + NativeWind + Zustand 项目骨架，支持 `local-first`（expo-sqlite）和 `backend-api`（apiFetch）两种数据层模式。 |

## 安装

```bash
# 查看所有可用 skill
npx skills add https://github.com/wd0415/skills.git --list

# 安装单个 skill（全局 + 跳过确认）
npx skills add https://github.com/wd0415/skills.git --skill scaffolding-expo-rn-app -g -y

# 安装多个 skill
npx skills add https://github.com/wd0415/skills.git --skill scaffolding-expo-rn-app --skill <other-skill> -g -y

# 安装全部 skill
npx skills add https://github.com/wd0415/skills.git --all -g
```
