"use strict";

var test = require("node:test");
var assert = require("node:assert/strict");
var thisDay = require("../lib/thisDay");

test("Dec 5 1994 is a weekday; Dec 5 1993 is a Sunday color strip", function() {
	assert.equal(thisDay.isColorStrip(1994, 12, 5), false);
	assert.equal(thisDay.isColorStrip(1993, 12, 5), true);
	assert.equal(thisDay.weekday(1993, 12, 5), 0);
});

test("default preferColor maps Dec 5 2026 to the Sunday nearest yearOffset", function() {
	var chosen = thisDay.chooseThisDayDate(new Date(2026, 11, 5), {});
	assert.equal(chosen.preferredYear, 1994);
	assert.equal(chosen.date, "1993-12-05");
	assert.equal(chosen.candidates[0].color, true);
	assert.equal(thisDay.viewerPageUrl(chosen.date), "https://dilbert-viewer.herokuapp.com/1993-12-05");
});

test("preferColor false keeps yearOffset 32 on Dec 5 1994", function() {
	var chosen = thisDay.chooseThisDayDate(new Date(2026, 11, 5), { preferColor: false });
	assert.equal(chosen.preferredYear, 1994);
	assert.equal(chosen.date, "1994-12-05");
	assert.equal(thisDay.viewerPageUrl(chosen.date), "https://dilbert-viewer.herokuapp.com/1994-12-05");
});

test("startYear still prefers a Sunday when preferColor is on", function() {
	var chosen = thisDay.chooseThisDayDate(new Date(2026, 11, 5), {
		yearOffset: 32,
		startYear: 2001
	});
	assert.equal(chosen.preferredYear, 2001);
	assert.equal(chosen.candidates[0].color, true);
	assert.equal(chosen.date, "1999-12-05");
});

test("startYear with preferColor false pins that year", function() {
	var chosen = thisDay.chooseThisDayDate(new Date(2026, 11, 5), {
		startYear: 2001,
		preferColor: false
	});
	assert.equal(chosen.date, "2001-12-05");
});

test("yearOffset 0 prefers a Sunday before the last strip", function() {
	var chosen = thisDay.chooseThisDayDate(new Date(2026, 11, 5), { yearOffset: 0 });
	assert.equal(chosen.preferredYear, 2026);
	assert.equal(chosen.date, "2021-12-05");
	assert.equal(chosen.candidates[0].color, true);
});

test("April 24 with startYear 1994 is already a Sunday color strip", function() {
	var chosen = thisDay.chooseThisDayDate(new Date(2026, 3, 24), { startYear: 1994 });
	assert.equal(chosen.date, "1994-04-24");
	assert.equal(chosen.candidates[0].color, true);
	assert.equal(thisDay.viewerPageUrl(chosen.date), "https://dilbert-viewer.herokuapp.com/1994-04-24");
});

test("Feb 29 prefers a Sunday leap year", function() {
	var chosen = thisDay.chooseThisDayDate(new Date(2024, 1, 29), { startYear: 1994 });
	assert.equal(chosen.preferredYear, 1994);
	assert.equal(chosen.date, "2004-02-29");
	assert.equal(thisDay.isColorStrip(2004, 2, 29), true);
	assert.ok(chosen.candidates.every(function(item) {
		return item.month === 2 && item.day === 29;
	}));
});

test("Jan 1 startYear 1989 walks to the first in-range Sunday", function() {
	var chosen = thisDay.chooseThisDayDate(new Date(2026, 0, 1), { startYear: 1989 });
	assert.equal(chosen.date, "1995-01-01");
	assert.equal(chosen.candidates[0].color, true);
});

test("March 10 startYear 2023 prefers the previous Sunday year", function() {
	var chosen = thisDay.chooseThisDayDate(new Date(2026, 2, 10), { startYear: 2023 });
	assert.equal(chosen.date, "2019-03-10");
	assert.equal(chosen.candidates[0].color, true);
});

test("December 5 startYear 2023 prefers a Sunday before the last strip", function() {
	var chosen = thisDay.chooseThisDayDate(new Date(2026, 11, 5), { startYear: 2023 });
	assert.equal(chosen.date, "2021-12-05");
});

test("candidate order is Sundays first, then weekdays, preferred year then older then newer", function() {
	var dates = thisDay.candidateDates(new Date(2026, 11, 5), { yearOffset: 32 });
	assert.equal(dates[0].date, "1993-12-05");
	assert.ok(dates[0].color);
	var firstWeekday = dates.findIndex(function(item) {
		return !item.color;
	});
	assert.ok(firstWeekday > 0);
	assert.equal(dates[firstWeekday].date, "1994-12-05");
	var sundays = dates.filter(function(item) {
		return item.color;
	});
	var weekdays = dates.filter(function(item) {
		return !item.color;
	});
	assert.equal(sundays.length + weekdays.length, dates.length);
	assert.ok(sundays.every(function(item, i) {
		return dates[i].date === item.date;
	}));
});

test("normalizeInterval floors short values at one minute", function() {
	assert.equal(thisDay.normalizeInterval(1000), 60000);
	assert.equal(thisDay.normalizeInterval("nope"), 36000000);
});
