"use strict";

// Dilbert ran 1989-04-16 through 2023-03-12. Dates outside that window
// 500 on dilbert-viewer.herokuapp.com; invalid calendar dates 404.
var FIRST_YEAR = 1989;
var LAST_YEAR = 2023;
var FIRST_DATE = "1989-04-16";
var LAST_DATE = "2023-03-12";
var DEFAULT_YEAR_OFFSET = 32;
var DEFAULT_INTERVAL = 36000000;
var MIN_INTERVAL = 60000;
var VIEWER_BASE = "https://dilbert-viewer.herokuapp.com";

var MONTHS = [
	"January",
	"February",
	"March",
	"April",
	"May",
	"June",
	"July",
	"August",
	"September",
	"October",
	"November",
	"December"
];

function pad2(n) {
	return String(n).padStart(2, "0");
}

function isoDate(year, month, day) {
	return year + "-" + pad2(month) + "-" + pad2(day);
}

function isLeapYear(year) {
	return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function isRealCalendarDate(year, month, day) {
	if (month < 1 || month > 12 || day < 1 || day > 31) {
		return false;
	}
	if (month === 2 && day === 29 && !isLeapYear(year)) {
		return false;
	}
	var dt = new Date(year, month - 1, day);
	return dt.getFullYear() === year && dt.getMonth() === month - 1 && dt.getDate() === day;
}

function localMonthDay(now) {
	var dt = now ? new Date(now) : new Date();
	return {
		year: dt.getFullYear(),
		month: dt.getMonth() + 1,
		day: dt.getDate()
	};
}

function displayDateFromIso(iso) {
	var parts = String(iso).split("-");
	var year = Number(parts[0]);
	var month = Number(parts[1]);
	var day = Number(parts[2]);
	if (!year || !month || !day) {
		return iso;
	}
	return MONTHS[month - 1] + " " + day + ", " + year;
}

function normalizeInterval(value) {
	var ms = Number(value);
	if (!isFinite(ms)) {
		ms = DEFAULT_INTERVAL;
	}
	if (ms < MIN_INTERVAL) {
		ms = MIN_INTERVAL;
	}
	return ms;
}

function viewerBase(config) {
	var base = config && config.viewerUrl ? String(config.viewerUrl).trim() : VIEWER_BASE;
	return base.replace(/\/+$/, "") || VIEWER_BASE;
}

function viewerPageUrl(date, config) {
	return viewerBase(config) + "/" + date;
}

function resolvePreferredYear(nowYear, config) {
	var startYear = Number(config && config.startYear);
	if (Number.isInteger(startYear) && startYear >= 1) {
		return startYear;
	}
	var offset = DEFAULT_YEAR_OFFSET;
	if (config && config.yearOffset != null && config.yearOffset !== "") {
		var parsed = Number(config.yearOffset);
		if (isFinite(parsed) && parsed >= 0) {
			offset = Math.floor(parsed);
		}
	}
	return nowYear - offset;
}

function dateInPublicationRange(iso) {
	return iso >= FIRST_DATE && iso <= LAST_DATE;
}

// Calendar weekday for a Y-M-D triple. 0 = Sunday. UTC so the machine
// timezone cannot shift the civil date.
function weekday(year, month, day) {
	return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

// Dilbert Sunday strips are the color ones; weekdays are black and white.
function isColorStrip(year, month, day) {
	return weekday(year, month, day) === 0;
}

function preferColorEnabled(config) {
	return !(config && config.preferColor === false);
}

function pushCandidate(dates, year, month, day) {
	if (!isRealCalendarDate(year, month, day)) {
		return;
	}
	var iso = isoDate(year, month, day);
	if (!dateInPublicationRange(iso)) {
		return;
	}
	dates.push({
		date: iso,
		year: year,
		month: month,
		day: day,
		color: isColorStrip(year, month, day)
	});
}

function colorFirst(dates) {
	var color = [];
	var rest = [];
	dates.forEach(function(item) {
		(item.color ? color : rest).push(item);
	});
	return color.concat(rest);
}

// Same month/day in a past year. startYear wins over yearOffset.
// Preferred year first, then older years, then newer years. Never random.
// Sunday (color) strips are tried first unless preferColor is false.
function candidateDates(now, config) {
	var today = localMonthDay(now);
	var preferredYear = resolvePreferredYear(today.year, config);
	var dates = [];
	var year;
	for (year = preferredYear; year >= FIRST_YEAR; year--) {
		pushCandidate(dates, year, today.month, today.day);
	}
	for (year = preferredYear + 1; year <= LAST_YEAR; year++) {
		pushCandidate(dates, year, today.month, today.day);
	}
	if (preferColorEnabled(config)) {
		return colorFirst(dates);
	}
	return dates;
}

function chooseThisDayDate(now, config) {
	var dates = candidateDates(now, config);
	var today = localMonthDay(now);
	return {
		date: dates.length ? dates[0].date : null,
		year: dates.length ? dates[0].year : null,
		month: today.month,
		day: today.day,
		preferredYear: resolvePreferredYear(today.year, config),
		candidates: dates
	};
}

module.exports = {
	FIRST_YEAR: FIRST_YEAR,
	LAST_YEAR: LAST_YEAR,
	FIRST_DATE: FIRST_DATE,
	LAST_DATE: LAST_DATE,
	DEFAULT_YEAR_OFFSET: DEFAULT_YEAR_OFFSET,
	DEFAULT_INTERVAL: DEFAULT_INTERVAL,
	MIN_INTERVAL: MIN_INTERVAL,
	VIEWER_BASE: VIEWER_BASE,
	pad2: pad2,
	isoDate: isoDate,
	isLeapYear: isLeapYear,
	isRealCalendarDate: isRealCalendarDate,
	localMonthDay: localMonthDay,
	displayDateFromIso: displayDateFromIso,
	normalizeInterval: normalizeInterval,
	viewerBase: viewerBase,
	viewerPageUrl: viewerPageUrl,
	resolvePreferredYear: resolvePreferredYear,
	weekday: weekday,
	isColorStrip: isColorStrip,
	preferColorEnabled: preferColorEnabled,
	candidateDates: candidateDates,
	chooseThisDayDate: chooseThisDayDate
};
