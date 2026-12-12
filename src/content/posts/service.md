---
published: 2026-07-18
aliases:
  - 服务
title: 服务
description: GoAPI 和 GitHub 卡片服务入口，以及如何替换链接来加速访问 GitHub 原始文件和用户上传的图片。
expired: true
new: services
---
# API
地址：
::link{url="https://api.zjh.li" title="API" desc="GoAPI"}
::github{repo="zjhcx/goapi"}
# GitHub卡片
地址：
::link{url="https://ghcd.zjh.li" title="GitHub卡片" desc="GitHub卡片服务"}
# GitHub加速
## 文件加速
**地址：** [https://ghraw.zjh.li](https://ghraw.zjh.li)
**用法：** 直接将[https://raw.githubusercontent.com](https://raw.githubusercontent.com)改成[https://ghraw.zjh.li](https://ghraw.zjh.li)即可
[https://ghraw.zjh.li/用户名/仓库/refs/heads/分支/文件路径](https://ghraw.zjh.li/用户名/仓库/refs/heads/分支/文件路径)
**示例：** 访问zjhcx/fl仓库main分支中的1 2.jpeg文件
[https://ghraw.zjh.li/zjhcx/fl/refs/heads/main/1%202.jpeg](https://ghraw.zjh.li/zjhcx/fl/refs/heads/main/1%202.jpeg)
## 用户上传图片加速
**地址：** [https://ghraw.zjh.li](https://ghui.zjh.li)
**用法：** 直接将[https://user-images.githubusercontent.com](https://user-images.githubusercontent.com)改成[https://ghraw.zjh.li](https://ghraw.zjh.li)即可
