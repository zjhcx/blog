import I18nKey from "./i18n/i18nKey";
import type {
	AnalyticsConfig,
	BackupConfig,
	BangumiConfig as BangumiConfigType,
	CommentConfig as CommentConfigType,
	CustomHtmlConfig as CustomHtmlConfigType,
	DynamicConfig as DynamicConfigType,
	ExpressiveCodeConfig,
	FansConfig as FansConfigType,
	FavoritesConfig as FavoritesConfigType,
	FilesConfig as FilesConfigType,
	FollowsConfig as FollowsConfigType,
	FriendLink,
	I18nConfig,
	LicenseConfig,
	LinksPageConfig as LinksPageConfigType,
	MomentsConfig as MomentsConfigType,
	MusicConfig as MusicConfigType,
	NavBarConfig,
	ProfileConfig,
	SiteConfig,
	ViewCountConfig,
} from "./types/config";
import { LinkPreset } from "./types/config";

export const siteConfig: SiteConfig = {
	title: "Chenxi's Blog",
	subtitle: "开源项目与自托管笔记",
	description:
		"Chenxi 的个人博客，记录开源项目、自托管服务和建站实践，包括 GitHub 工具、短链接、域名配置与 CDN 加速。",
	url: "https://zjh.li", // 默认站点地址（可被环境变量 SITE 覆盖）
	repoUrl: "https://github.com/zjhcx/blog", // 页脚展示的开源仓库地址，留空则不显示
	lang: "zh_CN", // 语言代码, e.g. 'en', 'zh_CN', 'ja', etc.
	themeColor: {
		hue: 250, // Default hue for the theme color, from 0 to 360. e.g. red: 0, teal: 200, cyan: 250, pink: 345
		fixed: false, // Hide the theme color picker for visitors
	},
	banner: {
		enable: false,
		src: "/gthlwp0.jpg", // Relative to the /src directory. Relative to the /public directory if it starts with '/'
		position: "center", // Equivalent to object-position, only supports 'top', 'center', 'bottom'. 'center' by default
		credit: {
			enable: false, // Display the credit text of the banner image
			text: "", // Credit text to be displayed
			url: "", // (Optional) URL link to the original artwork or artist's page
		},
	},
	toc: {
		enable: true, // Display the table of contents on the right side of the post
		depth: 2, // Maximum heading depth to show in the table, from 1 to 3
	},
	favicon: [
		// Leave this array empty to use the default favicon
		// {
		//   src: '/favicon/icon.png',    // Path of the favicon, relative to the /public directory
		//   theme: 'light',              // (Optional) Either 'light' or 'dark', set only if you have different favicons for light and dark mode
		//   sizes: '32x32',              // (Optional) Size of the favicon, set only if you have favicons of different sizes
		// }
	],
};

// 禁用指定语言（填写语言代码如 "th"、"zh_TW" 或 URL 前缀如 "zh-tw"，默认语言 zh_CN 不可禁用）。
// 被禁用的语言不会生成静态页面、不会出现在语言切换器、hreflang 与 sitemap.xml 中。
export const i18nConfig: I18nConfig = {
	disabled: ["es", "th", "vi", "tr", "id"],
};

// 备份页部署平台展示配置（支持内置图标 esa / cloudflare / edgeone / vercel / netlify，或任意 Iconify 图标名）。
export const backupConfig: BackupConfig = {
	deployments: {
		"Cloudflare Pages": {
			label: "Cloudflare Pages",
			icon: "cloudflare",
			color: "#F38020",
		},
		"Alibaba Cloud ESA Pages": {
			label: "Alibaba Cloud ESA Pages",
			i18nKey: "backupDeploymentEsa",
			icon: "esa",
			color: "#FF6A00",
		},
		"EdgeOne Pages": {
			label: "EdgeOne Pages",
			icon: "edgeone",
			color: "#0052D9",
		},
		Vercel: {
			label: "Vercel",
			icon: "vercel",
		},
		Netlify: {
			label: "Netlify",
			icon: "netlify",
			color: "#00C7B7",
		},
	},
};

// 两种统计可独立开启；关闭或缺少必要参数时不加载对应脚本。
export const analyticsConfig: AnalyticsConfig = {
	google: {
		enable: false,
		measurementId: "", // Google Analytics 4 衡量 ID，如 G-XXXXXXXXXX
	},
	umami: {
		enable: false,
		scriptUrl: "https://u.zjh.li/script.js",
		websiteId: "af3c55e4-3bc6-40d6-a4aa-b3c32f8d65ed",
	},
};

export const viewCountConfig: ViewCountConfig = {
	source: "api",
	apiUrl: "https://bcnt.zjh.li",
};

// Trusted HTML only. The strings are rendered as-is and are not sanitized.
export const customHtmlConfig: CustomHtmlConfigType = {
	top: "", // Inserted immediately after <body>
	footer:
		'<a href="https://icp.gov.moe/?keyword=20267892" target="_blank">萌ICP备20267892号</a><br><a href="https://lemail.asia/ticp.php?keyword=66666666" target="_blank">TICP备66666666号</a>', // Appended below the built-in footer content
	bottom: "", // Inserted immediately before </body>
};

export const BangumiConfig: BangumiConfigType = {
	enable: true,
	source: "api", // json: 读取 src/data/bangumi.json；api: 构建时请求 B 站接口，目前风控不严重，建议使用 api
	uid: 3546871542843760,
	type: 1, // 1: 追番, 2: 追剧
	pn: 1, // 请求页码
	ps: 30, // 请求个数，必须在 30 及以下
	jsonPath: "src/data/bangumi.json", // B 站 API 原始返回格式，用于对抗风控
	pageSize: 8, // 每页展示数量
	hidePaginationWhenSinglePage: true, // 只有一页时隐藏底部分页
};

export const MusicConfig: MusicConfigType = {
	enable: true,
	source: "json", // json: 读取 src/data/music.json；api: 请求 MusicConfig.apiUrl
	jsonPath: "src/data/music.json",
	apiUrl: "",
	defaultVolume: 0.72,
};

export const MomentsConfig: MomentsConfigType = {
	enable: true,
	limit: 30, // 多个 RSS 源合并后的最大展示条数
	pageSize: 8, // 每页展示数量
	hidePaginationWhenSinglePage: true, // 只有一页时隐藏底部分页
	sources: [
		// {
		// 	name: "示例博客",
		// 	url: "https://example.com/rss.xml",
		// 	homepage: "https://example.com",
		// 	avatar: "https://example.com/avatar.png",
		// },
		{
			name: "CDNJS",
			url: "https://status.cdnjs.com/history.rss",
			homepage: "https://status.cdnjs.com/",
			avatar: "https://cdnjs.com/_/f7a2ebfb819c118086546e481876aef6.svg",
		},
		{
			name: "EdgeCat",
			url: "https://blog.catp.cc/atom.xml",
			homepage: "https://catp.cc",
			avatar: "https://file.catp.cc/avatar.png",
		},
		{
			name: "ahyun的爱孤岛",
			url: "https://ahyun.org.cn/rss.xml",
			homepage: "https://ahyun.org.cn",
			avatar:
				"https://img.ahyun.org.cn/ahyun%E7%9A%84%E7%88%B1%E5%AD%A4%E5%B2%9B%E4%B9%8B%E5%BE%80%E6%97%A5%E5%9B%9E%E5%BF%86/20260807174352286.png",
		},
	],
};

export const FollowsConfig: FollowsConfigType = {
	enable: true,
	source: "json", // json: 读取 src/data/follows.json；api: 构建时请求 B 站接口，容易触发风控失败
	uid: 3546871542843760, // 即 B 站 vmid
	pn: 1, // 构建时请求页码
	ps: 50, // 构建时请求个数
	jsonPath: "src/data/follows.json", // B 站 API 原始返回格式，用于对抗风控
	pageSize: 16, // 每页展示数量
	hidePaginationWhenSinglePage: true, // 只有一页时隐藏底部分页
};

export const FansConfig: FansConfigType = {
	enable: true,
	source: "json", // json: 读取 src/data/fans.json；api: 构建时请求 B 站接口，容易触发风控失败
	uid: 3546871542843760, // 即 B 站 vmid
	pn: 1, // 构建时请求页码
	ps: 50, // 构建时请求个数
	jsonPath: "src/data/fans.json", // B 站 API 原始返回格式，用于对抗风控
	pageSize: 16, // 每页展示数量
	hidePaginationWhenSinglePage: true, // 只有一页时隐藏底部分页
};

export const DynamicConfig: DynamicConfigType = {
	enable: true,
	source: "json", // json: 读取 src/data/dynamic.json；api: 构建时请求 B 站接口，容易触发风控失败
	uid: 3546871542843760, // 即 B 站 host_mid
	jsonPath: "src/data/dynamic.json", // B 站 API 原始返回格式，用于对抗风控
	pageSize: 8, // 每页展示数量
	hidePaginationWhenSinglePage: true, // 只有一页时隐藏底部分页
};

export const FavoritesConfig: FavoritesConfigType = {
	enable: true,
	uid: 3546871542843760, // 即 B 站 up_mid
	listSource: "api", // json: 读取 src/data/favorites.json；api: 构建时请求收藏夹列表
	listJsonPath: "src/data/favorites.json",
	detailSource: "api", // json: 读取 src/data/favs/{mediaId}.json；api: 构建时请求收藏夹视频列表
	detailJsonDir: "src/data/favs",
	foldersPageSize: 12,
	resourcesPageSize: 12,
	apiPageSize: 40,
	hidePaginationWhenSinglePage: true,
};

export const FilesConfig: FilesConfigType = {
	enable: true,
	source: "api", // json: 读取 src/data/files.json；api: 请求 OpenList 实例接口
	apiBaseUrl: "https://ol.zcx.app", // OpenList 实例地址，如 https://ol.zcx.app
	rootPath: "/", // 起始浏览目录
	perPage: 50, // 每页展示条数
	jsonPath: "src/data/files.json", // OpenList 静态回退数据文件
};

export const navBarConfig: NavBarConfig = {
	links: [
		LinkPreset.Home,
		LinkPreset.Archive,
		LinkPreset.About,
		LinkPreset.Links,
		/* ...(MomentsConfig.enable ? [LinkPreset.Moments] : []), */ // 朋友圈不建议放在导航栏
		/* ...(BangumiConfig.enable ? [LinkPreset.Bangumi] : []), */ // 追番不建议放在导航栏
		/* ...(FollowsConfig.enable ? [LinkPreset.Follows] : []), */ // B 站关注不建议放在导航栏
		/* ...(FansConfig.enable ? [LinkPreset.Fans] : []), */ // B 站粉丝不建议放在导航栏
		/* ...(DynamicConfig.enable ? [LinkPreset.Dynamic] : []), */ // B 站动态不建议放在导航栏
		/* ...(FavoritesConfig.enable ? [LinkPreset.Favorites] : []), */ // B 站收藏夹不建议放在导航栏
		{
			name: "应用",
			url: "https://zcx.app",
			external: true,
			i18nKey: "apps",
		},
		{
			name: "其他",
			url: "/other/", // Internal links should not include the base path, as it is automatically added
			external: false, // Show an external link icon and will open in a new tab
			i18nKey: I18nKey.other,
		},
	],
};

export const linksConfig: FriendLink[] = [
	{
		name: "GitHub",
		url: "https://github.com",
		avatar: "https://github.com/github.png",
		desc: "GitHub 是一个面向开源及私有软件项目的托管平台",
		descI18nKey: "friendGithubDescription",
	},
	{
		name: "OpenAI",
		url: "https://openai.com",
		avatar: "https://github.com/openai.png",
		desc: "ChatGPT",
		descI18nKey: "friendOpenAIDescription",
	},
	{
		name: "哔哩哔哩",
		url: "https://www.bilibili.com",
		avatar: "https://www.bilibili.com/favicon.ico",
		desc: "哔哩哔哩",
		descI18nKey: "friendBilibiliDescription",
	},
	{
		name: "X",
		url: "https://x.com",
		avatar: "https://x.com/favicon.ico",
		desc: "社交平台",
		descI18nKey: "friendXDescription",
	},
	{
		name: "Discord",
		url: "https://discord.com",
		avatar:
			"https://cdn.prod.website-files.com/6257adef93867e50d84d30e2/62fddf0fde45a8baedcc7ee5_847541504914fd33810e70a0ea73177e%20(2)-1.png",
		desc: "Discord 是一个流行的聊天和社交平台",
		descI18nKey: "friendDiscordDescription",
	},
	{
		name: "Cloudflare",
		url: "https://cloudflare.com",
		avatar: "https://cloudflare.com/favicon.ico",
		desc: "赛博活佛",
		descI18nKey: "friendCloudflareDescription",
	},
	{
		name: "飞起的小窝",
		url: "https://feiqi3.cn",
		avatar: "https://pic.feiqi3.cn/blogPic/avatar_feiqi3.png",
		desc: "在开发游戏的狐狸",
		descI18nKey: "friendFeiqiDescription",
	},
	{
		name: "EdgeCat",
		url: "https://catp.cc",
		avatar: "https://file.catp.cc/avatar.png",
		desc: "说时依旧，有泪如倾",
		descI18nKey: "friendEdgeCatDescription",
	},
	{
		name: "ahyun的爱孤岛",
		url: "https://ahyun.org.cn",
		avatar:
			"https://img.ahyun.org.cn/ahyun%E7%9A%84%E7%88%B1%E5%AD%A4%E5%B2%9B%E4%B9%8B%E5%BE%80%E6%97%A5%E5%9B%9E%E5%BF%86/20260807174352286.png",
		desc: "问灵十三载，候一不归人",
	},
	{
		name: "電籽的灵质空间 | 小小电子xxdz 主站",
		url: "https://xxdz-official.github.io/x/",
		avatar:
			"https://i1.hdslb.com/bfs/face/87e609940c74ed2e7dcf6b2b19b3029f8e1566e1.jpg",
		desc: "小小电子xxdz（電籽）的个人官网，分享原创项目、B站视频、术力口音乐、编程作品等",
	},
	{
		name: "linmeng'blog",
		url: "https://kslinmeng.cn/",
		avatar:
			"https://cdn.kslinmeng.cn/gh/tanf/my-photos@main/new-windows1/20260901222623983.png",
		desc: "爱吃柠檬",
	},
];

export const LinksPageConfig: LinksPageConfigType = {
	pageSize: 12,
	hidePaginationWhenSinglePage: true,
};

export const profileConfig: ProfileConfig = {
	avatar: "/avatar.webp", // Relative to the /src directory. Relative to the /public directory if it starts with '/'
	name: "Chenxi",
	bio: "114514",
	links: [
		{
			name: "哔哩哔哩",
			icon: "fa6-brands:bilibili",
			url: "https://space.bilibili.com/3546871542843760",
		},
		{
			name: "GitHub",
			icon: "fa6-brands:github",
			url: "https://github.com/zjhcx",
		},
		{
			name: "X",
			icon: "fa6-brands:x-twitter", // Visit https://icones.js.org/ for icon codes
			// You will need to install the corresponding icon set if it's not already included
			// `pnpm add @iconify-json/<icon-set-name>`
			url: "https://x.com/zjhcx",
		},
		{
			name: "Discord",
			icon: "fa6-brands:discord",
			url: "https://discord.com/users/1498586217070202910",
		},
		{
			name: "Reddit",
			icon: "fa6-brands:reddit",
			url: "https://www.reddit.com/user/zjhcx/",
		},
		{
			name: "YouTube",
			icon: "fa6-brands:youtube",
			url: "https://www.youtube.com/@zjhcx",
		},
		{
			name: "TikTok",
			icon: "fa6-brands:tiktok",
			url: "https://www.tiktok.com/@zjhcx12",
		},
		{
			name: "Facebook",
			icon: "fa6-brands:facebook",
			url: "https://www.facebook.com/profile.php?id=61589201685052",
		},
		{
			name: "Instagram",
			icon: "fa6-brands:instagram",
			url: "https://www.instagram.com/zjhcx12/",
		},
		{
			name: "Telegram",
			icon: "fa6-brands:telegram",
			url: "https://t.me/zjhcx12",
		},
	],
};

export const CommentConfig: CommentConfigType = {
	enable: true,
	serverURL: "https://cmt.zjh.li",
	capApiEndpoint: "https://cap.zjh.li/28ba7b93bd/",
	capWidgetUrl: "/vendor/cap/cap.min.js",
	capFloating: true,
	capFloatingPosition: "top",
	capFloatingOffset: 8,
};

export const licenseConfig: LicenseConfig = {
	enable: true,
	name: "CC BY-NC-SA 4.0",
	url: "https://creativecommons.org/licenses/by-nc-sa/4.0/",
};

export const expressiveCodeConfig: ExpressiveCodeConfig = {
	// Note: Some styles (such as background color) are being overridden, see the astro.config.mjs file.
	// Please select a dark theme, as this blog theme currently only supports dark background color
	theme: "github-dark",
};
