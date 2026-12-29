# 三谋演武场 · 离线分享版

**[下载完整离线包（ZIP）](https://github.com/youbaokang/sanmou-arena/raw/refs/heads/main/offline/sanmou-arena-offline.zip)**　·　[只下载演武场（HTML）](https://github.com/youbaokang/sanmou-arena/raw/refs/heads/main/offline/三谋演武场.html)

请先用有仓库访问权限的 GitHub 账号登录。将 ZIP 完整解压后，双击 **从这里开始.html**。已克隆仓库的同伴可以直接打开本目录下的同名文件。用 Edge 或 Chrome 即可，无需安装游戏、Node.js 或数据库软件。

| 打开文件 | 可以做什么 |
| --- | --- |
| 三谋演武场.html | 手动模拟、自动配将、连战统计、查看及导出逐击战报 |
| 三谋配将查询.html | 检索 116 名武将和 251 个战法，对比武将属性与缘分 |
| 三谋伤害试算.html | 估算兵刃和谋略单击伤害，对照实际数值 |
| 桃园对魏武_模拟战报.html | 查看种子 37001 的示例对战 |

以上四个工具页面均可单独保存后离线打开。导航页需要与它们放在同一目录。完整 ZIP 另附使用说明、示例排名 CSV、SQLite 配将数据库和 SQL 查询示例。

卡池和已存阵容仅保存在当前浏览器，换设备前请先导出。模拟使用玩家整理的模型，部分战法近似处理，胜率仅用于比较候选阵容。外部资料链接需要联网。

此目录保存分享时的网页快照。修改源码后，运行 `node build.cjs` 重新生成演武场，核对后同步更新这里的单页和压缩包。详见[开发说明](../README.md)和[公式说明](../docs/formulas.md)。

离线包 SHA-256　`f7ffc39902d84285d1b509926600f2c8ab2f8b2b4882603ef172610f22da6ce9`
