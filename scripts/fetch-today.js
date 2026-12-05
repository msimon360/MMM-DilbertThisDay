#!/usr/bin/env node
"use strict";

var thisDay = require("../lib/thisDay");
var viewerLib = require("../lib/viewer");

async function main() {
	var now = new Date();
	var config = {
		yearOffset: process.env.YEAR_OFFSET ? Number(process.env.YEAR_OFFSET) : thisDay.DEFAULT_YEAR_OFFSET,
		startYear: process.env.START_YEAR ? Number(process.env.START_YEAR) : null
	};
	var chosen = thisDay.chooseThisDayDate(now, config);
	var local = thisDay.localMonthDay(now);
	console.log("local today: " + thisDay.isoDate(local.year, local.month, local.day));
	console.log("preferred year: " + chosen.preferredYear +
		(config.startYear ? " (startYear)" : " (yearOffset " + config.yearOffset + ")"));
	console.log("chosen date: " + chosen.date);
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

	var image = await fetch(result.img, {
		method: "GET",
		redirect: "follow",
		signal: AbortSignal.timeout(20000)
	});
	if (!image.ok) {
		console.error("image HTTP " + image.status);
		process.exit(1);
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
