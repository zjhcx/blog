import type { CollectionEntry } from "astro:content";
import type { APIRoute } from "astro";
import { getSortedPosts } from "@utils/content-utils";

export async function getStaticPaths() {
	const posts = await getSortedPosts();
	return posts.map((entry) => ({
		params: { slug: entry.data.resolvedSlug || entry.id },
		props: { entry },
	}));
}

export const GET: APIRoute = ({ props }) => {
	const entry = props.entry as CollectionEntry<"posts">;
	const title = entry.data.title.replace(/\s+/g, " ").trim();
	return new Response(`# ${title}\n\n${entry.body || ""}\n`, {
		headers: { "Content-Type": "text/markdown; charset=utf-8" },
	});
};
