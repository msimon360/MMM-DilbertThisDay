"use strict";

var test = require("node:test");
var assert = require("node:assert/strict");
var thisDay = require("../lib/thisDay");
var viewerLib = require("../lib/viewer");

test("fetches today's this-day strip from dilbert-viewer.herokuapp.com", async function() {
	var now = new Date();
	var local = thisDay.localMonthDay(now);
	var chosen = thisDay.chooseThisDayDate(now, { yearOffset: thisDay.DEFAULT_YEAR_OFFSET });
	assert.ok(chosen.date, "a publication date should exist for this month/day");
	assert.equal(chosen.month, local.month);
	assert.equal(chosen.day, local.day);
	assert.match(chosen.date, /^\d{4}-\d{2}-\d{2}$/);

	var viewer = viewerLib.createViewer();
	var result = await viewer.selectComic(now, { yearOffset: thisDay.DEFAULT_YEAR_OFFSET });
	assert.ok(result.img, "viewer should return a comic image. skipped=" + JSON.stringify(result.skipped));
	assert.equal(result.date.slice(5), thisDay.isoDate(local.year, local.month, local.day).slice(5));
	assert.match(result.img, /^https:\/\//);
	assert.ok(result.url.indexOf("dilbert-viewer.herokuapp.com/" + result.date) !== -1);
	assert.equal(result.color, true, "today's this-day strip should be a Sunday color comic");

	var image = await viewer.fetchImage(result.img);
	if (image && image.ok) {
		var bytes = Buffer.from(await image.arrayBuffer());
		assert.ok(bytes.length > 500, "image should have a body");
		return;
	}
	// Wayback sometimes 429s; the module only needs the viewer page and image URL.
	assert.match(result.img, /^https:\/\/web\.archive\.org\//);
});
