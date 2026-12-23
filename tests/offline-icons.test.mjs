import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { addCollection, generateIcon } from "@iconify/svelte/dist/offline-functions";
import { iconifyOffline } from "../src/plugins/vite-iconify-offline.mjs";

test("all Svelte icon names, including conditional states, render offline", () => {
	const plugin = iconifyOffline();
	const id = plugin.resolveId("virtual:iconify-offline");
	const source = plugin.load.call({ warn: assert.fail }, id);
	const collections = JSON.parse(source.slice("export default ".length, -1));
	for (const collection of collections) addCollection(collection);

	const icons = new Set();
	const loadedPrefixes = new Set(collections.map((c) => c.prefix));
	for (const file of readdirSync("src", { recursive: true })) {
		if (!file.endsWith(".svelte")) continue;
		const code = readFileSync(`src/${file}`, "utf8");
		if (!/<Icon\s/.test(code)) continue;
		assert.ok(code.includes("iconify-offline"), file);
		for (const [, name] of code.matchAll(/["'`]([a-z][\w-]*:[a-z0-9-]+)["'`]/g)) {
			const prefix = name.split(":")[0];
			if (loadedPrefixes.has(prefix)) icons.add(name);
		}
	}
	assert.ok(icons.size > 0);
	for (const icon of icons) {
		assert.ok(generateIcon({ icon })?.body, `Missing offline icon: ${icon}`);
	}
});
