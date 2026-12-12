---
published: 2026-07-18
aliases:
  - 服务
title: サービス
description: GoAPI および GitHub カードサービスへのリンクと、URL 置換による GitHub 生ファイル・ユーザーアップロード画像の高速化方法。
lang: ja
expired: true
new: services
---

# API
URL：
::link{url="https://api.zjh.li" title="API" desc="GoAPI"}
::github{repo="zjhcx/goapi"}

# GitHub カード
URL：
::link{url="https://ghcd.zjh.li" title="GitHub カード" desc="GitHub カードサービス"}

# GitHub 高速化
## ファイル高速化
**URL：** [https://ghraw.zjh.li](https://ghraw.zjh.li)
**使い方：** [https://raw.githubusercontent.com](https://raw.githubusercontent.com) を [https://ghraw.zjh.li](https://ghraw.zjh.li) に置き換えるだけです
[https://ghraw.zjh.li/ユーザー名/リポジトリ/refs/heads/ブランチ/ファイルパス](https://ghraw.zjh.li/ユーザー名/リポジトリ/refs/heads/ブランチ/ファイルパス)
**例：** `zjhcx/fl` リポジトリの `main` ブランチにある `1 2.jpeg` ファイルへアクセスする場合
[https://ghraw.zjh.li/zjhcx/fl/refs/heads/main/1%202.jpeg](https://ghraw.zjh.li/zjhcx/fl/refs/heads/main/1%202.jpeg)

## ユーザーアップロード画像高速化
**URL：** [https://ghraw.zjh.li](https://ghui.zjh.li)
**使い方：** [https://user-images.githubusercontent.com](https://user-images.githubusercontent.com) を [https://ghraw.zjh.li](https://ghraw.zjh.li) に置き換えるだけです
