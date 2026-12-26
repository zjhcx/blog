import type { CollectionEntry } from "astro:content";

export type PostForList = {
	slug: string;
	data: CollectionEntry<"posts">["data"];
};

export type Tag = { name: string; count: number };
export type Category = Tag & { url: string };

export function getCategorySlug(
	category: string | null,
	uncategorized: string,
) {
	const name = category?.trim();
	return !name || name.toLowerCase() === uncategorized.toLowerCase()
		? "uncategorized"
		: name;
}

function addPost(
	groups: Map<string, PostForList[]>,
	key: string,
	post: PostForList,
) {
	const group = groups.get(key);
	if (group) group.push(post);
	else groups.set(key, [post]);
}

function byName(a: { name: string }, b: { name: string }) {
	return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
}

export function buildPostArchive(posts: PostForList[], uncategorized: string) {
	const byTag = new Map<string, PostForList[]>();
	const byCategory = new Map<string, PostForList[]>();
	for (const post of posts) {
		for (const tag of new Set(post.data.tags)) {
			addPost(byTag, tag, post);
		}
		const slug = getCategorySlug(post.data.category, uncategorized);
		addPost(byCategory, slug, post);
	}

	const tags = Array.from(byTag, ([name, posts]) => ({
		name,
		count: posts.length,
		posts,
	})).sort(byName);
	const categories = Array.from(byCategory, ([slug, posts]) => ({
		name: slug === "uncategorized" ? uncategorized : slug,
		slug,
		count: posts.length,
		posts,
	})).sort(byName);
	return { posts, tags, categories };
}
