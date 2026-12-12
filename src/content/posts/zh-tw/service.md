---
published: 2026-07-18
aliases:
  - 服务
title: 服務
description: GoAPI 與 GitHub 卡片服務入口，以及如何替換連結來加速存取 GitHub 原始檔案與使用者上傳的圖片。
lang: zh_TW
expired: true
new: services
---

# API
網址：
::link{url="https://api.zjh.li" title="API" desc="GoAPI"}
::github{repo="zjhcx/goapi"}

# GitHub 卡片
網址：
::link{url="https://ghcd.zjh.li" title="GitHub 卡片" desc="GitHub 卡片服務"}

# GitHub 加速
## 檔案加速
**網址：** [https://ghraw.zjh.li](https://ghraw.zjh.li)
**用法：** 直接將 [https://raw.githubusercontent.com](https://raw.githubusercontent.com) 改為 [https://ghraw.zjh.li](https://ghraw.zjh.li) 即可
[https://ghraw.zjh.li/使用者名稱/儲存庫/refs/heads/分支/檔案路徑](https://ghraw.zjh.li/使用者名稱/儲存庫/refs/heads/分支/檔案路徑)
**範例：** 存取 zjhcx/fl 儲存庫 main 分支中的 `1 2.jpeg` 檔案
[https://ghraw.zjh.li/zjhcx/fl/refs/heads/main/1%202.jpeg](https://ghraw.zjh.li/zjhcx/fl/refs/heads/main/1%202.jpeg)

## 使用者上傳圖片加速
**網址：** [https://ghraw.zjh.li](https://ghui.zjh.li)
**用法：** 直接將 [https://user-images.githubusercontent.com](https://user-images.githubusercontent.com) 改為 [https://ghraw.zjh.li](https://ghraw.zjh.li) 即可
