import type { CollectionEntry } from "astro:content";
import type { APIRoute } from "astro";
import { getPrefixedLocaleParams } from "@i18n/locales";
import { getSortedPosts } from "@utils/content-utils";

export async function getStaticPaths() {
	const paths = [];
	for (const { params: localeParams, props: localeProps } of getPrefixedLocaleParams()) {
		const posts = await getSortedPosts(localeProps.locale);
		for (const entry of posts) {
			paths.push({
				params: {
					locale: localeParams.locale,
					slug: entry.data.resolvedSlug || entry.id,
				},
				props: { entry },
			});
		}
	}
	return paths;
}

export const GET: APIRoute = ({ props }) => {
	const entry = props.entry as CollectionEntry<"posts">;
	const title = entry.data.title.replace(/\s+/g, " ").trim();
	return new Response(`# ${title}\n\n${entry.body || ""}\n`, {
		headers: { "Content-Type": "text/markdown; charset=utf-8" },
	});
};
