# 三谋演武场

离线配将研究工具。可以编辑双方阵容，逐击查看模拟战报，批量模拟，或在指定对手后从已有卡池搜索胜率较高的搭配。伤害与治疗采用玩家模型，部分战法做了近似，尚未经过逐击实测校准。

## 第一次运行

使用 Node.js 18 或更新版本。构建和核心测试只用 Node.js 内置模块。已在 Node.js 24 下验证，无需安装游戏、数据库服务或 npm 依赖。

```sh
node build.cjs
node --test tests/engine.test.cjs tests/search.test.cjs
```

双击生成的 `dist/三谋演武场.html` 即可离线使用。需要直接显示自动配将时，可以在文件网址末尾添加 `#auto`。运行时不读取工作目录中的数据文件。构建后只需分发这个 HTML。

## 从哪里改

| 任务 | 源文件 |
| --- | --- |
| 伤害、治疗、兵力、回合、随机判定 | [src/engine.js](src/engine.js) |
| 主动、被动与追击、指挥 | [active.js](src/skills/active.js) · [passive.js](src/skills/passive.js) · [command.js](src/skills/command.js) |
| 初始属性、成长和自带战法关联 | [data/heroes.json](data/heroes.json) |
| 发动率、图鉴描述、待核提示与出处 | [data/skills.json](data/skills.json) |
| 阵容预设与配置校验 | [src/setup.js](src/setup.js) |
| 候选偏好与自动搜索、复测排名 | [affinity.js](src/auto/affinity.js) · [search.js](src/auto/search.js) |
| 手动对战、自动配将与报表 | [app.js](src/ui/app.js) · [match.js](src/ui/match.js) |
| 构建顺序与 Node 模型接口 | [tools/model.cjs](tools/model.cjs) · [build.cjs](build.cjs) |

**改战法倍率时请同步更新对应 JS 规则、JSON 描述及测试。** JSON 中的 `summary` 用于展示，程序不会自动把文字变成执行逻辑。新增或更名时还要检查预设、自动配将偏好和武将关联。

参阅[公式与实测校准](docs/formulas.md)了解每个参数的用途。参阅[协作与回归](CONTRIBUTING.md)了解如何验证更改。

## 在 Node.js 中调用

```js
const { example, simulate } = require('./tools/model.cjs').loadModel();
const config = example();
const report = simulate(config, config.seed, true);
console.log(report.outcome, report.hp, report.events.length);
```

默认示例种子为 37001，当前基线是甲方获胜、第 7 回合结束，双方余兵 24095 和 0，共 573 条记录。此值用于核对程序行为，随模型更新可能改变。

## 边界与来源

仓库中的 116 名武将、251 项战法是原项目数据库中演武场使用的快照。数据按武将或战法名称索引，各条目保留 `source_url` 等来源字段。当前版本可直接维护这两份 JSON。图鉴和公式参考[三谋助手图鉴](https://www.sgmdtx.com/wujiang/)与[玩家机制整理](https://www.bilibili.com/opus/1164737380549132305)。

项目不依赖旧工作区、游戏运行文件或原始 SQLite 库。原项目另有的单击试算页、完整图鉴、缘分表和个人战报采集目录不属于这个工程。浏览器卡池和已存阵容只保存在本地，可通过页面导入导出。
