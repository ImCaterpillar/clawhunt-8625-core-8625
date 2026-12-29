# ClawHunt #8625 · B1 Visual Coding 题包（房产中介 · #00343）

本仓库是订单 #8625 的完整评测题包：一道「房产中介 · Visual Coding 网站开发 · 困难」原创题目，包含原始需求、输入素材、参考成品与验收 rubric 四部分。

## 目录结构

| 目录 | 内容 |
| --- | --- |
| `01_task_and_materials/` | `brief.md` 原始任务书（含两轮需求演进）；`materials/` 输入素材 `listings.json`、`market_stats.json` |
| `02_reference_solution/` | 参考成品「浦江汇 · 高端置业云图」：原生 HTML5 + CSS3 + ES Modules JS，离线可运行 |
| `03_acceptance_rubric/` | `rubric.json`（26 条布尔判据）、`score_rubric.py` 自动评分脚本、`verify_uniqueness.py` |
| `04_source_and_license/` | 来源与 MIT 授权说明（含 AI 训练/评测/改写授权） |
| `evidence/` | 无头浏览器真实交互测试截图与 `clean_verify.log` |
| `scenario_identity.json` | 本订单唯一场景与产品身份声明 |

## 快速运行参考成品

```bash
cd 02_reference_solution
python -m http.server 8000
# 打开 http://127.0.0.1:8000/
```

零外部 CDN、零 API Key、零构建步骤，断网可用。

## 自评分

```bash
python 03_acceptance_rubric/score_rubric.py
```

退出码 0 且全部判据为 True。

## 原创声明

本作品为订单 #8625（场景 #00343 房产中介）单题专属原创，产品名「浦江汇 · 高端置业云图」、配色、页面布局与数据均独立设计，不与其他订单重复。
