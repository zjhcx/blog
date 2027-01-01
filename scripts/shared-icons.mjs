import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

// Only move astro-icon's self-contained paths. Keep gradients, nested references,
// custom markup and the SVGs managed by Svelte in their original documents.
const symbolPattern = /<symbol id="(ai:[\w-]+:[\w-]+)"><path fill="currentColor" d="[a-zA-Z0-9., +\-]+"\/><\/symbol>/g;
const usePattern = /<use href="#(ai:[\w-]+:[\w-]+)"><\/use>/g;

export async function shareIcons(files, root, base) {
	if (files.length < 2) return;
	const counts = new Map();
	for (const file of files) {
		const html = await readFile(file, "utf8");
		for (const [symbol] of html.matchAll(symbolPattern)) {
			counts.set(symbol, (counts.get(symbol) ?? 0) + 1);
		}
	}

	// Avoid making every visitor download icons unique to individual routes.
	const shared = [...counts.keys()].filter((symbol) => counts.get(symbol) > files.length / 2).sort();
	if (!shared.length) return;
	const ids = new Map(shared.map((symbol, index) => [symbol, `i${index}`]));
	const symbols = shared.map((symbol) => symbol.replace(/id="[^"]+"/, `id="${ids.get(symbol)}"`));
	const sprite = `<svg xmlns="http://www.w3.org/2000/svg">${symbols.join("")}</svg>`;
	const hash = createHash("sha256").update(sprite).digest("hex").slice(0, 12);
	const asset = `_astro/icons.${hash}.svg`;
	await writeFile(path.join(root, asset), sprite);
	const url = encodeURI(path.posix.join("/", base, asset));

	for (const file of files) {
		const html = await readFile(file, "utf8");
		const local = new Map();
		const stripped = html.replace(symbolPattern, (symbol, id) => {
			if (!ids.has(symbol)) return symbol;
			local.set(id, ids.get(symbol));
			return "";
		});
		if (!local.size) continue;
		const output = stripped.replace(usePattern, (use, id) =>
			local.has(id) ? `<use href="${url}#${local.get(id)}"></use>` : use,
		);
		await writeFile(file, output);
	}
	console.log(`Shared ${shared.length} common icons across ${files.length} pages.`);
}
