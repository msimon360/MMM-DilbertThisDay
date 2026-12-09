"use strict";

var test = require("node:test");
var assert = require("node:assert/strict");
var fs = require("node:fs");
var path = require("node:path");
var viewerLib = require("../lib/viewer");

var fixtures = path.join(__dirname, "fixtures");

function load(name) {
	return fs.readFileSync(path.join(fixtures, name), "utf8");
}

test("parses minified viewer HTML for image, date, and empty title", function() {
	var parsed = viewerLib.parseViewerPage(load("comic-1994-04-24.html"), "1994-04-24");
	assert.equal(parsed.missing, false);
	assert.equal(parsed.date, "1994-04-24");
	assert.equal(parsed.displayDate, "Sunday April 24, 1994");
	assert.equal(parsed.title, "");
	assert.equal(
		parsed.img,
		"https://web.archive.org/web/20230303030654im_/https://assets.amuniversal.com/875c80e09f6c012f2fe600163e41dd5b"
	);
});

test("parses a titled strip", function() {
	var parsed = viewerLib.parseViewerPage(load("comic-2023-03-12.html"), "2023-03-12");
	assert.equal(parsed.missing, false);
	assert.equal(parsed.date, "2023-03-12");
	assert.equal(parsed.title, "App Error");
	assert.match(parsed.img, /^https:\/\/web\.archive\.org\//);
});

test("treats a 404 viewer page as missing", function() {
	var parsed = viewerLib.parseViewerPage(load("not-found-1994-02-29.html"), "1994-02-29");
	assert.equal(parsed.missing, true);
	assert.equal(parsed.img, null);
});

test("treats a 500 viewer page as missing", function() {
	var parsed = viewerLib.parseViewerPage(load("error-2023-12-05.html"), "2023-12-05");
	assert.equal(parsed.missing, true);
	assert.equal(parsed.img, null);
});

test("falls back to og:image when the comic img tag is absent", function() {
	var html = "<meta property=og:image content=https://example.com/strip.png>" +
		"<h1>Monday December 05, 1994</h1>";
	var parsed = viewerLib.parseViewerPage(html, "1994-12-05");
	assert.equal(parsed.img, "https://example.com/strip.png");
	assert.equal(parsed.displayDate, "Monday December 05, 1994");
	assert.equal(parsed.missing, false);
});

test("selectComic tries a Sunday color strip first", async function() {
	var requested = [];
	var pages = {
		"https://dilbert-viewer.herokuapp.com/1993-12-05": {
			status: 200,
			body: load("comic-1994-04-24.html").replace(/1994-04-24/g, "1993-12-05")
		}
	};
	var viewer = viewerLib.createViewer({
		fetch: async function(url) {
			requested.push(url);
			var page = pages[url];
			if (!page) {
				return {
					ok: false,
					status: 500,
					text: async function() {
						return load("error-2023-12-05.html");
					}
				};
			}
			return {
				ok: true,
				status: 200,
				text: async function() {
					return page.body;
				}
			};
		}
	});
	var result = await viewer.selectComic(new Date(2026, 11, 5), { yearOffset: 32 });
	assert.equal(requested[0], "https://dilbert-viewer.herokuapp.com/1993-12-05");
	assert.equal(result.date, "1993-12-05");
	assert.equal(result.color, true);
	assert.ok(result.img);
});

test("selectComic skips a missing preferred year when preferColor is false", async function() {
	var pages = {
		"https://dilbert-viewer.herokuapp.com/1994-12-05": {
			status: 500,
			body: load("error-2023-12-05.html")
		},
		"https://dilbert-viewer.herokuapp.com/1993-12-05": {
			status: 200,
			body: load("comic-1994-04-24.html").replace(/1994-04-24/g, "1993-12-05")
		}
	};
	var viewer = viewerLib.createViewer({
		fetch: async function(url) {
			var page = pages[url];
			if (!page) {
				return {
					ok: false,
					status: 500,
					text: async function() {
						return load("error-2023-12-05.html");
					}
				};
			}
			return {
				ok: page.status >= 200 && page.status < 300,
				status: page.status,
				text: async function() {
					return page.body;
				}
			};
		}
	});
	var result = await viewer.selectComic(new Date(2026, 11, 5), {
		yearOffset: 32,
		preferColor: false
	});
	assert.equal(result.date, "1993-12-05");
	assert.ok(result.img);
	assert.ok(result.skipped.some(function(item) {
		return item.date === "1994-12-05" && item.reason === "missing-image";
	}));
});
