---
published: 2026-07-18
aliases:
  - 服务
title: Servicios
description: Accesos a GoAPI y al servicio de tarjetas de GitHub, además de cómo reemplazar enlaces para acelerar archivos raw e imágenes subidas por usuarios en GitHub.
lang: es
expired: true
new: services
---

# API
URL:
::link{url="https://api.zjh.li" title="API" desc="GoAPI"}
::github{repo="zjhcx/goapi"}

# Tarjetas de GitHub
URL:
::link{url="https://ghcd.zjh.li" title="Tarjetas de GitHub" desc="Servicio de tarjetas de GitHub"}

# Aceleración de GitHub
## Aceleración de archivos
**URL:** [https://ghraw.zjh.li](https://ghraw.zjh.li)
**Uso:** Simplemente cambia [https://raw.githubusercontent.com](https://raw.githubusercontent.com) por [https://ghraw.zjh.li](https://ghraw.zjh.li)
[https://ghraw.zjh.li/usuario/repositorio/refs/heads/rama/ruta-del-archivo](https://ghraw.zjh.li/usuario/repositorio/refs/heads/rama/ruta-del-archivo)
**Ejemplo:** Acceder al archivo `1 2.jpeg` en la rama `main` del repositorio `zjhcx/fl`
[https://ghraw.zjh.li/zjhcx/fl/refs/heads/main/1%202.jpeg](https://ghraw.zjh.li/zjhcx/fl/refs/heads/main/1%202.jpeg)

## Aceleración de imágenes subidas por usuarios
**URL:** [https://ghraw.zjh.li](https://ghui.zjh.li)
**Uso:** Simplemente cambia [https://user-images.githubusercontent.com](https://user-images.githubusercontent.com) por [https://ghraw.zjh.li](https://ghraw.zjh.li)
