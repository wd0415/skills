---
name: prompt-quality-review
description: Use when the user has written (or is about to use) a prompt and wants a structured quality assessment — runs an 8-dimension rubric (goal / context / constraints / examples / verifiability / reproducibility / efficiency / robustness) and returns a score plus concrete rewrites. Triggers on phrases like "看看这个 prompt 怎么样", "评估一下我的 prompt", "改改这个 prompt", "prompt 评分".
---

# Prompt Quality Review

## Overview

A deterministic rubric for judging whether a prompt is "good enough" to ship — and for turning a mediocre prompt into a strong one. Built on one definition and eight dimensions.

> **Good prompt** = given minimal input, the model produces the expected output with the highest possible probability.

The user gets back three things every time:
1. A score (0–16, eight dimensions × 0–2)
2. The two or three dimensions dragging the score down, with one-line diagnosis each
3. A rewritten version of their prompt that closes those gaps

## When to Use

- The user pasted a prompt and asked "怎么样 / 行不行 / 能不能用 / 帮我看看".
- The user asks for a score, an evaluation, a critique, or a rewrite of a prompt.
- The user says "prompt 评分", "评估 prompt", "改 prompt", "prompt review".
- The user is about to put a prompt into production and wants a sanity check first.

**Do NOT use for:** explaining prompt engineering concepts in general (use the `brainstorming` or `using-superpowers` skills), or for writing a brand-new prompt from scratch on a known task template (use `writing-skills` or just answer directly).

## The 8-Dimension Rubric

Score each dimension 0 / 1 / 2. Total: 0–16.

| # | Dimension | Self-check question |
|---|---|---|
| 1 | **Goal clarity** | After reading the prompt, does the model know what to do? Any ambiguity? |
| 2 | **Context sufficiency** | Are audience / scenario / purpose / background all stated? |
| 3 | **Constraint specificity** | Are length, format, style, and tone pinned down — or left as "差不多就行"? |
| 4 | **Example coverage** | For non-trivial tasks, are 1–3 examples provided? (Optional for simple tasks) |
| 5 | **Output verifiability** | Can the output be judged right/wrong against an explicit standard? |
| 6 | **Reproducibility** | Running it 3 times — does the core result stay consistent? |
| 7 | **Token economy** | Is the prompt free of redundancy, repetition, and "fluff"? |
| 8 | **Robustness** | On edge inputs (empty, malformed, adversarial) — does it still behave? |

**Score bands:** 0–8 rewrite-from-scratch · 9–12 fix 2–3 weak dimensions · 13+ ship it · 15+ reuse as template.

## Workflow

### Step 1 — Read the prompt
If the user only describes a task ("我想写个 prompt 让模型……") without pasting one, ask them to paste the draft. Do not score a vague description.

### Step 2 — Score each of the 8 dimensions
Walk the rubric top to bottom. For any dimension that scores 0, write one short sentence naming what's missing. For dimensions that score 2, do not narrate — just give the tick.

### Step 3 — Identify the 2–3 weakest dimensions
Sort dimensions by score ascending, surface the bottom two or three. Each gets one concrete fix.

### Step 4 — Rewrite the prompt
Apply the fixes inline. The rewrite should be **the same intent** as the original, but tighter. Show before / after so the user learns the pattern, not just the result.

### Step 5 — Optional: flag production risks
If the prompt is going into a product (RAG, agent, batch job), also call out:
- Hallucination risk (does the prompt allow the model to "fill in" facts it doesn't have?)
- Cost (rough token count; suggest prompt caching if long and reused)
- Failure mode (what happens on empty output, refusal, or timeout?)

## Output Format

Return Markdown with this structure (in this order):

```
## 评分: X / 16
[one-sentence verdict: ship / fix / rewrite]

## 八维打分
| # | 维度 | 分 | 备注 |
|---|------|---|------|
| 1 | 目标明确 | 2 | ... |
...

## 最弱的 2-3 项
- **维度 N (X 分)**: 缺什么 → 怎么补(一句话)
- ...

## 重写后的 prompt
```
[rewritten prompt here, in a code block]
```

## 改动说明
- 把 [X] 改成 [Y],因为 [理由]
- ...

## 生产风险(可选,仅当用户要上生产)
- ...
```

Keep the total response under ~60 lines. If the original prompt is long (>30 lines), put the rewrite first and the scoring table after.

## Worked Examples

### Example A — vague request

User prompt: `帮我写个产品介绍`

| # | Dimension | Score | Note |
|---|---|---|---|
| 1 | Goal | 0 | "产品介绍" 没说是哪款产品、什么场景 |
| 2 | Context | 0 | 无受众、无渠道、无目的 |
| 3 | Constraints | 0 | 没长度、没格式、没风格 |
| 4 | Examples | 0 | 无 |
| 5 | Verifiable | 1 | 能判断"写了没",但无法判断"好不好" |
| 6 | Reproducible | 0 | 自由空间太大,跑 3 次结果会完全不同 |
| 7 | Token economy | 2 | 短 |
| 8 | Robustness | 0 | 任何边角输入都会跑偏 |

**Score: 3 / 16 → rewrite-from-scratch.**

Rewrite:
```
写一段 80 字以内的产品介绍,用于官网首页 Hero 区。
- 目标用户:中小企业的市场负责人
- 产品:Snowpeak,AI 营销文案生成工具
- 核心卖点:输入 3 个关键词,10 秒生成可投放的广告文案
- 风格:简洁有力,不要堆砌形容词
- 不要使用"赋能/赛道/闭环"等黑话
```

### Example B — looks specific, isn't

User prompt: `写一篇 500 字的文章,介绍大语言模型,结构清晰。`

Score: 9 / 16 (Goal 2, Context 1, Constraints 1, Examples 0, Verifiable 1, Reproducible 1, Economy 2, Robustness 1).
Weakest: Constraints (缺风格 / 受众 / 格式) and Examples.

Rewrite:
```
写一篇 600 字的中文科普文章,面向非技术产品经理,介绍大语言模型的工作原理。
结构:
  ① 用一个生活类比开头(不超过 50 字)
  ② 正文 3 段(训练 / 推理 / 局限)
  ③ 结尾给 3 个可执行建议
风格:通俗,避免术语;必要时用一句话解释。
输出:Markdown。
```

## Common Mistakes to Avoid

- **Don't score a prompt the user described in prose but didn't paste.** Ask for the actual text.
- **Don't give all 2s by default.** Be honest — a 2 means "this dimension is genuinely nailed", not "I have nothing to say".
- **Don't rewrite so aggressively that the user's intent changes.** Preserve the task; only tighten the wording.
- **Don't lecture prompt engineering theory.** The user came for a score, not a tutorial. Save the theory for the related skills.
- **Don't skip the score band.** A score without "ship / fix / rewrite" is hard to act on.

## Verification

Before returning, confirm:
- [ ] All 8 dimensions scored (no skips)
- [ ] At least one dimension got ≤ 1 (if everything is 2, you're being too generous)
- [ ] Rewrite is in a code block and is paste-ready
- [ ] Total response ≤ 60 lines (unless the original prompt is long)

For deeper prompt-engineering theory and templates, see [`docs/rubric-deep-dive.md`](./docs/rubric-deep-dive.md).
For worked before/after cases across domains (writing, code, analysis, agent design), see [`docs/examples.md`](./docs/examples.md).
