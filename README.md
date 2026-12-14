# Claude Code Skills

我的 Claude Code skill 仓库。

## 当前 skill

| Skill | 简介 |
|---|---|
| [scaffolding-expo-rn-app](./skills/scaffolding-expo-rn-app/SKILL.md) | 快速搭建一个 Expo + React Native + TypeScript + NativeWind + Zustand 项目骨架，支持 `local-first`（expo-sqlite）和 `backend-api`（apiFetch）两种数据层模式。 |
| [prompt-quality-review](./skills/prompt-quality-review/SKILL.md) | 用 8 维评估框架（目标/上下文/约束/示例/可验/可复现/经济/鲁棒）给 prompt 打分（0–16）并给出重写版本，覆盖写作、代码、分析、Agent 场景。 |
| [admin-design-guide](./skills/admin-design-guide/SKILL.md) | 后台管理系统设计指南，帮助产品经理和开发人员从运营视角评审原型、优化交互、编写验收步骤及选择组件。 |

## 安装

```bash
# 查看所有可用 skill
npx skills add https://github.com/wd0415/skills.git --list

# 安装单个 skill（全局 + 跳过确认）
npx skills add https://github.com/wd0415/skills.git --skill scaffolding-expo-rn-app -g -y
npx skills add https://github.com/wd0415/skills.git --skill prompt-quality-review -g -y
npx skills add https://github.com/wd0415/skills.git --skill admin-design-guide -g -y

# 安装多个 skill
npx skills add https://github.com/wd0415/skills.git --skill scaffolding-expo-rn-app --skill prompt-quality-review -g -y

# 安装全部 skill
npx skills add https://github.com/wd0415/skills.git --all -g
```
