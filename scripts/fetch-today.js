#!/usr/bin/env node
"use strict";

var thisDay = require("../lib/thisDay");
var viewerLib = require("../lib/viewer");

async function main() {
	var now = new Date();
	var config = {
		yearOffset: process.env.YEAR_OFFSET ? Number(process.env.YEAR_OFFSET) : thisDay.DEFAULT_YEAR_OFFSET,
		startYear: process.env.START_YEAR ? Number(process.env.START_YEAR) : null,
		preferColor: process.env.PREFER_COLOR === "0" ? false : true
	};
	var chosen = thisDay.chooseThisDayDate(now, config);
	var local = thisDay.localMonthDay(now);
	console.log("local today: " + thisDay.isoDate(local.year, local.month, local.day));
	console.log("preferred year: " + chosen.preferredYear +
		(config.startYear ? " (startYear)" : " (yearOffset " + config.yearOffset + ")"));
	console.log("chosen date: " + chosen.date +
		(chosen.candidates[0] && chosen.candidates[0].color ? " (Sunday color)" : " (weekday)"));
	console.log("viewer url: " + thisDay.viewerPageUrl(chosen.date, config));

	var viewer = viewerLib.createViewer();
	var result = await viewer.selectComic(now, config);
	if (!result.img) {
		console.error("fetch failed; skipped:");
		(result.skipped || []).forEach(function(item) {
			console.error("  " + item.date + " " + item.reason +
				(item.status ? " HTTP " + item.status : ""));
		});
		process.exit(1);
	}

	console.log("fetched date: " + result.date);
	console.log("display date: " + result.displayDate);
	if (result.title) {
		console.log("title: " + result.title);
	}
	console.log("image: " + result.img);

	var image = await viewer.fetchImage(result.img);
	if (!image || !image.ok) {
		console.log("image HTTP " + (image ? image.status : "none") +
			" (viewer page ok; archive.org may rate-limit the GIF)");
		console.log("ok");
		return;
	}
	var bytes = Buffer.from(await image.arrayBuffer());
	console.log("image bytes: " + bytes.length + " type: " + (image.headers.get("content-type") || ""));
	if (bytes.length < 100) {
		console.error("image body too small");
		process.exit(1);
	}
	console.log("ok");
}

main().catch(function(err) {
	console.error(err && err.stack ? err.stack : err);
	process.exit(1);
});
