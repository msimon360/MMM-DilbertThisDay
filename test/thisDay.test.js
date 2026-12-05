"use strict";

var test = require("node:test");
var assert = require("node:assert/strict");
var thisDay = require("../lib/thisDay");

test("default yearOffset 32 maps Dec 5 2026 to 1994-12-05", function() {
	var chosen = thisDay.chooseThisDayDate(new Date(2026, 11, 5), {});
	assert.equal(chosen.preferredYear, 1994);
	assert.equal(chosen.date, "1994-12-05");
	assert.equal(thisDay.viewerPageUrl(chosen.date), "https://dilbert-viewer.herokuapp.com/1994-12-05");
});

test("startYear overrides yearOffset", function() {
	var chosen = thisDay.chooseThisDayDate(new Date(2026, 11, 5), {
		yearOffset: 32,
		startYear: 2001
	});
	assert.equal(chosen.preferredYear, 2001);
	assert.equal(chosen.date, "2001-12-05");
});

test("yearOffset 0 is this calendar year, then clamped to last strip", function() {
	var chosen = thisDay.chooseThisDayDate(new Date(2026, 11, 5), { yearOffset: 0 });
	assert.equal(chosen.preferredYear, 2026);
	assert.equal(chosen.date, "2022-12-05");
});

test("April 24 with startYear 1994 is the example viewer URL", function() {
	var chosen = thisDay.chooseThisDayDate(new Date(2026, 3, 24), { startYear: 1994 });
	assert.equal(chosen.date, "1994-04-24");
	assert.equal(thisDay.viewerPageUrl(chosen.date), "https://dilbert-viewer.herokuapp.com/1994-04-24");
});

test("Feb 29 skips non-leap preferred year and keeps month/day", function() {
	var chosen = thisDay.chooseThisDayDate(new Date(2024, 1, 29), { startYear: 1994 });
	assert.equal(chosen.preferredYear, 1994);
	assert.equal(chosen.date, "1992-02-29");
	assert.ok(chosen.candidates.every(function(item) {
		return item.month === 2 && item.day === 29;
	}));
});

test("Jan 1 startYear 1989 walks forward past the first strip", function() {
	var chosen = thisDay.chooseThisDayDate(new Date(2026, 0, 1), { startYear: 1989 });
	assert.equal(chosen.date, "1990-01-01");
});

test("March 10 startYear 2023 stays in range", function() {
	var chosen = thisDay.chooseThisDayDate(new Date(2026, 2, 10), { startYear: 2023 });
	assert.equal(chosen.date, "2023-03-10");
});

test("December 5 startYear 2023 walks back before the last strip", function() {
	var chosen = thisDay.chooseThisDayDate(new Date(2026, 11, 5), { startYear: 2023 });
	assert.equal(chosen.date, "2022-12-05");
});

test("candidate order is preferred year, then older, then newer", function() {
	var dates = thisDay.candidateDates(new Date(2026, 11, 5), { yearOffset: 32 });
	assert.equal(dates[0].date, "1994-12-05");
	assert.equal(dates[1].date, "1993-12-05");
	assert.ok(dates.some(function(item) {
		return item.date === "1995-12-05";
	}));
	var index1995 = dates.findIndex(function(item) {
		return item.year === 1995;
	});
	var index1993 = dates.findIndex(function(item) {
		return item.year === 1993;
	});
	assert.ok(index1993 < index1995);
});

test("normalizeInterval floors short values at one minute", function() {
	assert.equal(thisDay.normalizeInterval(1000), 60000);
	assert.equal(thisDay.normalizeInterval("nope"), 36000000);
});
