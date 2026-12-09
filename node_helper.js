"use strict";

// Node 18+ global fetch. No extra packages.
// Strips come from https://dilbert-viewer.herokuapp.com/YYYY-MM-DD
var NodeHelper = null;
try {
	NodeHelper = require("node_helper");
} catch (err) {
	NodeHelper = null;
}

var thisDay = require("./lib/thisDay");
var viewerLib = require("./lib/viewer");

function comicPayload(result) {
	return {
		img: result.img,
		date: result.date,
		displayDate: result.displayDate,
		title: result.title || "",
		color: result.color === true
	};
}

var defaultViewer = viewerLib.createViewer();

if (NodeHelper) {
	module.exports = NodeHelper.create({
		start: function() {
			console.log("Starting node helper: " + this.name);
			this.viewer = defaultViewer;
			this.cycle = null;
			this.generation = 0;
			this._queue = Promise.resolve();
		},

		socketNotificationReceived: function(notification, payload) {
			if (notification === "GET_COMIC") {
				this.enqueue({ type: "get", payload: payload || {} });
				return;
			}
			if (notification === "IMAGE_ERROR") {
				this.enqueue({ type: "image-error", payload: payload || {} });
			}
		},

		enqueue: function(job) {
			var self = this;
			this._queue = this._queue.then(function() {
				return self.handleJob(job);
			}).catch(function(err) {
				console.log("DilbertThisDay error -> " + (err && err.message ? err.message : err));
				self.sendSocketNotification("COMIC", { error: true });
			});
		},

		handleJob: async function(job) {
			if (job.type === "image-error") {
				await this.onImageError(job.payload);
				return;
			}
			await this.onGetComic(job.payload);
		},

		onGetComic: async function(payload) {
			var config = payload.config || {};
			var refresh = payload.refresh === true;
			var today = thisDay.localMonthDay();
			var interval = thisDay.normalizeInterval(config.updateInterval);
			var cycle = this.cycle;

			if (!refresh && cycle && cycle.current && Date.now() < cycle.expires &&
				cycle.month === today.month && cycle.day === today.day) {
				console.log("DilbertThisDay -> keeping " + cycle.current.date);
				this.sendSocketNotification("COMIC", comicPayload(cycle.current));
				return;
			}

			this.generation += 1;
			this.cycle = {
				month: today.month,
				day: today.day,
				expires: Date.now() + interval,
				exclude: new Set(),
				current: null,
				config: config,
				gen: this.generation
			};
			console.log("DilbertThisDay -> this day " +
				thisDay.isoDate(today.year, today.month, today.day).slice(5) + " local");
			await this.pickNext();
		},

		onImageError: async function(payload) {
			var cycle = this.cycle;
			if (!cycle || !cycle.current) {
				return;
			}
			if (payload && payload.img && payload.img !== cycle.current.img) {
				return;
			}
			console.log("DilbertThisDay -> image failed in the browser for " + cycle.current.date);
			cycle.exclude.add(cycle.current.year);
			cycle.current = null;
			await this.pickNext();
		},

		pickNext: async function() {
			var cycle = this.cycle;
			var gen = this.generation;
			var result = await this.viewer.selectComic(new Date(), cycle.config, {
				excludeYears: cycle.exclude
			});
			if (gen !== this.generation || this.cycle !== cycle) {
				return;
			}
			(result.skipped || []).forEach(function(item) {
				cycle.exclude.add(item.year);
				console.log("DilbertThisDay -> skip " + item.date + " (" + item.reason + ")");
			});
			if (!result.img) {
				cycle.current = null;
				console.log("DilbertThisDay -> no strip for month " + cycle.month + " day " + cycle.day);
				this.sendSocketNotification("COMIC", { error: true });
				return;
			}
			cycle.exclude.add(result.year);
			cycle.current = {
				img: result.img,
				date: result.date,
				displayDate: result.displayDate,
				title: result.title || "",
				year: result.year,
				color: result.color === true
			};
			console.log("DilbertThisDay -> " + result.date + " -> " + result.img);
			this.sendSocketNotification("COMIC", comicPayload(result));
		}
	});
}

module.exports.createViewer = viewerLib.createViewer;
module.exports.parseViewerPage = viewerLib.parseViewerPage;
module.exports.chooseThisDayDate = thisDay.chooseThisDayDate;
module.exports.candidateDates = thisDay.candidateDates;
module.exports.isColorStrip = thisDay.isColorStrip;
module.exports.resolvePreferredYear = thisDay.resolvePreferredYear;
module.exports.normalizeInterval = thisDay.normalizeInterval;
module.exports.localMonthDay = thisDay.localMonthDay;
module.exports.displayDateFromIso = thisDay.displayDateFromIso;
module.exports.isoDate = thisDay.isoDate;
module.exports.viewerPageUrl = thisDay.viewerPageUrl;
module.exports.FIRST_YEAR = thisDay.FIRST_YEAR;
module.exports.LAST_YEAR = thisDay.LAST_YEAR;
module.exports.FIRST_DATE = thisDay.FIRST_DATE;
module.exports.LAST_DATE = thisDay.LAST_DATE;
module.exports.DEFAULT_YEAR_OFFSET = thisDay.DEFAULT_YEAR_OFFSET;
module.exports.VIEWER_BASE = thisDay.VIEWER_BASE;
