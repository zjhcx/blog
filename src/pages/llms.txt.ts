import type { APIRoute } from "astro";
import { siteConfig } from "@/config";
import I18nKey from "@/i18n/i18nKey";
import { i18n } from "@/i18n/translation";
import { getSortedPosts } from "@/utils/content-utils";
import { absoluteUrl, resolveNewPostUrl } from "@/utils/url-utils";

function inline(value: string): string {
	return value.replace(/\s+/g, " ").trim().replace(/[\\`*_[\]<>]/g, "\\$&");
}

export const GET: APIRoute = async ({ site }) => {
	const posts = await getSortedPosts();
	const link = (path: string) => absoluteUrl(path, site ?? undefined);
	const lines = [
		`# ${inline(siteConfig.title)}`,
		"",
		`> ${inline(siteConfig.description || siteConfig.subtitle || siteConfig.title)}`,
		"",
		`## ${i18n(I18nKey.archive)}`,
		"",
		`- [${i18n(I18nKey.archive)}](${link("/archive/")})`,
		`- [${i18n(I18nKey.about)}](${link("/about/")})`,
		"",
		...posts.map((post) => {
			const description = inline(post.data.description);
			const postSlug = post.data.resolvedSlug || post.id;
			let expiredNote = "";
			if (post.data.expired) {
				const newTarget = post.data.new ? resolveNewPostUrl(post.data.new) : "";
				const newUrl = newTarget
					? /^https?:\/\//i.test(newTarget)
						? newTarget
						: link(newTarget)
					: "";
				expiredNote = newUrl
					? ` [${i18n(I18nKey.postExpired)}: ${i18n(I18nKey.postExpiredNotice)} ${i18n(I18nKey.postExpiredJumpNew)}: ${newUrl}]`
					: ` [${i18n(I18nKey.postExpired)}: ${i18n(I18nKey.postExpiredNotice)}]`;
			}
			return `- [${inline(post.data.title)}](${link(`/posts/${postSlug}/index.md`)})${expiredNote}${description ? `: ${description}` : ""}`;
		}),
		"",
	];
	return new Response(lines.join("\n"), {
		headers: { "Content-Type": "text/plain; charset=utf-8" },
	});
};
