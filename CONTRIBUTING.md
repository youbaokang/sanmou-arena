# 协作与回归

首次联调建议先用同一份默认配置和种子跑出可复现结果。每次只变更一组相关规则，在提交说明里写明依据、影响武将、预期差异与验证结果。

## 推荐分工

- 维护模型的人负责 `src/engine.js`、公式说明和固定数值测试。
- 维护战法的人按类型修改 `src/skills/`，必要时同步 `data/` 和预设。
- 配将搜索与界面可以分别在 `src/auto/` 和 `src/ui/` 开发。

同一技能若需要新事件，先约定事件名称、数据结构和触发时机。浏览器、后台工作线程和 Node.js 测试由同一组核心文件生成。请保持 `build.cjs` 中的 `/*AUTO_UI*/` 分界线，模型层不要使用 DOM、个人卡池或当前时间。

## 本地检查

```sh
node build.cjs
node --test tests/engine.test.cjs tests/search.test.cjs
node tests/full.cjs
```

- 构建会校验技能注册、武将自带关系、概率范围和阵容预设。
- 核心测试含满兵普攻 410、八千兵普攻 369、谋略样例 770，及兵力收支、种子复现、自动配将胜平负复算。
- 全卡池检查覆盖默认和深入搜索、战法不足六项、固定三将等情况。可用 `node tests/engine.test.cjs 3500` 增加随机测试量。
- 新增武将或改变默认阵容后，请同步更新测试中的样例、计数和页面提示。公式变化应保留旧数据作为对照，说明新基准来自哪里。

## 可选浏览器测试

需要 Python、Playwright 和 Edge。安装浏览器测试依赖可以在独立虚拟环境中执行。

```sh
python -m pip install playwright
python tests/browser/duel.py
python tests/browser/auto.py
```

默认浏览器通道为 `msedge`。可将环境变量 `BROWSER_CHANNEL` 改为 `chrome`，或置空使用 Playwright 自带的 Chromium（需事先安装）。测试在断网浏览器上下文中运行，截图和模拟导出结果放在 `test-results/`。

## 合并与分享

使用短期功能分支，每次合并附测试结果。评审时可互发同一份匿名阵容 JSON 与种子。数据和源码采用 UTF-8，构建得到的文件位于 `dist/`，重新构建会覆盖该目录下的单文件网页。

Git 中只维护工程源码、公开数据快照、文档和测试。请把个人卡池、游戏日志和实测截图留在工程外，协作时使用脱敏数据。若准备对外公开分发，请先核对数据来源和项目授权范围。
