/* This is a script to create a new post markdown file with front-matter */

import fs from "node:fs";
import path from "node:path";

function getDate() {
	const today = new Date();
	const year = today.getFullYear();
	const month = String(today.getMonth() + 1).padStart(2, "0");
	const day = String(today.getDate()).padStart(2, "0");

	return `${year}-${month}-${day}`;
}

const args = process.argv.slice(2);

if (args.length === 0) {
	console.error(`Error: No filename argument provided
Usage: npm run new-post -- <filename>`);
	process.exit(1); // Terminate the script and return error code 1
}

let fileName = args[0];

// Add .md extension if not present
const fileExtensionRegex = /\.(md|mdx)$/i;
if (!fileExtensionRegex.test(fileName)) {
	fileName += ".md";
}

const workspaceRoot = path.resolve(".");
const targetDir = path.resolve(workspaceRoot, "src/content/posts");
const fullPath = path.resolve(targetDir, fileName);
const relativePath = path.relative(targetDir, fullPath);

// Reject traversal rather than silently normalizing it, including Windows paths.
if (
	path.isAbsolute(args[0]) ||
	path.win32.isAbsolute(args[0]) ||
	args[0].includes("\\") ||
	args[0].split("/").includes("..") ||
	relativePath === "" ||
	relativePath === ".." ||
	relativePath.startsWith(`..${path.sep}`) ||
	path.isAbsolute(relativePath)
) {
	console.error("Error: Filename must stay inside src/content/posts");
	process.exit(1);
}

// Inspect every in-workspace ancestor with lstat: existsSync/stat would follow symlinks,
// while stopping at workspaceRoot avoids failing on OS-level symlinks (e.g. macOS /var) or read-only /.
function ensureDirectory(directory) {
	const rel = path.relative(workspaceRoot, directory);
	if (
		rel === "" ||
		rel === ".." ||
		rel.startsWith(`..${path.sep}`) ||
		path.isAbsolute(rel)
	) {
		throw new Error("Post directory must stay inside workspace");
	}
	let current = workspaceRoot;
	for (const segment of rel.split(path.sep)) {
		current = path.join(current, segment);
		let stat;
		try {
			stat = fs.lstatSync(current);
		} catch (error) {
			if (error.code !== "ENOENT") throw error;
			try {
				fs.mkdirSync(current);
			} catch (mkdirError) {
				if (mkdirError.code !== "EEXIST") throw mkdirError;
			}
			stat = fs.lstatSync(current);
		}
		if (stat.isSymbolicLink() || !stat.isDirectory()) {
			throw new Error("Post path contains a symlink or non-directory");
		}
	}
}

// JSON strings are YAML-compatible quoted scalars; also escape YAML controls/separators.
const title = JSON.stringify(args[0]).replace(
	/[\u007f-\u009f\u2028\u2029]/g,
	(character) => `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
);

const content = `---
title: ${title}
published: ${getDate()}
description: ''
image: ''
tags: []
category: ''
draft: false 
lang: ''
---
`;

try {
	ensureDirectory(path.dirname(fullPath));
	// Exclusive creation also rejects existing files and dangling final symlinks.
	fs.writeFileSync(fullPath, content, { flag: "wx" });
	console.log(`Post ${fullPath} created`);
} catch (error) {
	console.error(`Error: ${error.message}`);
	process.exit(1);
}
