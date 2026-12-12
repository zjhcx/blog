---
published: 2026-07-18
aliases:
  - 服务
title: Services
description: Entry points for GoAPI and GitHub Card services, plus how to rewrite URLs to accelerate GitHub raw files and user-uploaded images.
lang: en
expired: true
new: services
---

# API
URL:
::link{url="https://api.zjh.li" title="API" desc="GoAPI"}
::github{repo="zjhcx/goapi"}

# GitHub Cards
URL:
::link{url="https://ghcd.zjh.li" title="GitHub Cards" desc="GitHub Card Service"}

# GitHub Acceleration
## Raw File Acceleration
**URL:** [https://ghraw.zjh.li](https://ghraw.zjh.li)
**Usage:** Simply replace [https://raw.githubusercontent.com](https://raw.githubusercontent.com) with [https://ghraw.zjh.li](https://ghraw.zjh.li)
[https://ghraw.zjh.li/username/repo/refs/heads/branch/file-path](https://ghraw.zjh.li/username/repo/refs/heads/branch/file-path)
**Example:** Access `1 2.jpeg` on the `main` branch of `zjhcx/fl`
[https://ghraw.zjh.li/zjhcx/fl/refs/heads/main/1%202.jpeg](https://ghraw.zjh.li/zjhcx/fl/refs/heads/main/1%202.jpeg)

## User-Uploaded Image Acceleration
**URL:** [https://ghraw.zjh.li](https://ghui.zjh.li)
**Usage:** Simply replace [https://user-images.githubusercontent.com](https://user-images.githubusercontent.com) with [https://ghraw.zjh.li](https://ghraw.zjh.li)
