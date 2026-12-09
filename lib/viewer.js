"use strict";

var thisDay = require("./thisDay");

function decodeAttr(value) {
	return String(value || "")
		.replace(/&amp;/g, "&")
		.replace(/&quot;/g, "\"")
		.replace(/&#39;/g, "'")
		.replace(/&lt;/g, "<")
		.replace(/&gt;/g, ">")
		.trim();
}

function attr(tag, name) {
	var quoted = tag.match(new RegExp(name + "\\s*=\\s*(\"([^\"]*)\"|'([^']*)')", "i"));
	if (quoted) {
		return decodeAttr(quoted[2] != null ? quoted[2] : quoted[3]);
	}
	var unquoted = tag.match(new RegExp(name + "\\s*=\\s*([^\\s>]+)", "i"));
	return unquoted ? decodeAttr(unquoted[1]) : "";
}

function firstMatch(html, patterns) {
	for (var i = 0; i < patterns.length; i++) {
		var match = html.match(patterns[i]);
		if (match) {
			return match;
		}
	}
	return null;
}

function stripTags(value) {
	return String(value || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

function parseViewerPage(html, requestedDate) {
	html = String(html || "");
	var imgTag = firstMatch(html, [
		/<img\b[^>]*\balt\s*=\s*["']Comic for [^"']+["'][^>]*>/i,
		/<img\b[^>]*\bsrc\s*=[^>]*\balt\s*=\s*["']Comic for [^"']+["'][^>]*>/i
	]);
	var img = imgTag ? attr(imgTag[0], "src") : "";
	var imgDate = imgTag ? (attr(imgTag[0], "alt").match(/Comic for (\d{4}-\d{2}-\d{2})/i) || [])[1] : "";

	if (!img) {
		var og = firstMatch(html, [
			/<meta\b[^>]*\bproperty\s*=\s*og:image\b[^>]*>/i,
			/<meta\b[^>]*\bproperty\s*=\s*["']og:image["'][^>]*>/i
		]);
		if (og) {
			img = attr(og[0], "content");
		}
	}

	var heading = (html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i) || [])[1];
	var titleHeading = (html.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i) || [])[1];
	var pageTitle = (html.match(/<title>([\s\S]*?)<\/title>/i) || [])[1];
	var displayDate = stripTags(heading);
	var title = stripTags(titleHeading);
	var cleanPageTitle = stripTags(pageTitle);
	if (/^Comic Strip on /i.test(title)) {
		title = "";
	}

	var errorPage = /^(Not Found|Internal Error)( - |$)/i.test(cleanPageTitle);
	var missing = !img || errorPage;
	if (!img && /Comic for .+ not found/i.test(html)) {
		missing = true;
	}

	return {
		img: img || null,
		date: imgDate || requestedDate || null,
		displayDate: displayDate || (requestedDate ? thisDay.displayDateFromIso(requestedDate) : null),
		title: title || "",
		missing: missing,
		pageTitle: cleanPageTitle
	};
}

function createViewer(options) {
	options = options || {};
	var fetchImpl = options.fetch || fetch;

	async function fetchPage(date, config) {
		var url = thisDay.viewerPageUrl(date, config);
		var response = await fetchImpl(url, {
			method: "GET",
			redirect: "follow",
			headers: {
				Accept: "text/html",
				"User-Agent": "MMM-DilbertThisDay/1.0"
			},
			signal: AbortSignal.timeout(20000)
		});
		var html = await response.text();
		var parsed = parseViewerPage(html, date);
		if (!response.ok) {
			parsed.missing = true;
			parsed.img = null;
			parsed.status = response.status;
			parsed.url = url;
			return parsed;
		}
		parsed.status = response.status;
		parsed.url = url;
		if (!parsed.img) {
			parsed.missing = true;
		}
		return parsed;
	}

	async function selectComic(now, config, opts) {
		opts = opts || {};
		var exclude = opts.excludeYears instanceof Set ? opts.excludeYears : new Set(opts.excludeYears || []);
		var chosen = thisDay.chooseThisDayDate(now, config);
		var skipped = [];
		var candidates = chosen.candidates.filter(function(item) {
			return !exclude.has(item.year);
		});

		for (var i = 0; i < candidates.length; i++) {
			var item = candidates[i];
			var page;
			try {
				page = await fetchPage(item.date, config);
			} catch (err) {
				skipped.push({
					year: item.year,
					date: item.date,
					reason: "fetch-failed",
					error: err && err.message ? err.message : String(err)
				});
				continue;
			}
			if (page.missing || !page.img) {
				skipped.push({
					year: item.year,
					date: item.date,
					reason: page.status === 404 ? "not-found" : "missing-image",
					status: page.status
				});
				continue;
			}
			return {
				img: page.img,
				date: page.date || item.date,
				displayDate: page.displayDate || thisDay.displayDateFromIso(item.date),
				title: page.title || "",
				year: item.year,
				color: item.color === true,
				url: page.url,
				skipped: skipped,
				preferredYear: chosen.preferredYear
			};
		}

		return {
			img: null,
			date: null,
			displayDate: null,
			title: "",
			year: null,
			color: false,
			url: null,
			skipped: skipped,
			preferredYear: chosen.preferredYear
		};
	}

	async function fetchImage(url) {
		var last = null;
		for (var i = 0; i < 3; i++) {
			if (i) {
				await new Promise(function(resolve) {
					setTimeout(resolve, 1500 * i);
				});
			}
			last = await fetchImpl(url, {
				method: "GET",
				redirect: "follow",
				headers: {
					Accept: "image/*",
					"User-Agent": "MMM-DilbertThisDay/1.0"
				},
				signal: AbortSignal.timeout(20000)
			});
			if (last.ok || (last.status !== 429 && last.status !== 503)) {
				return last;
			}
		}
		return last;
	}

	return {
		fetchPage: fetchPage,
		selectComic: selectComic,
		fetchImage: fetchImage
	};
}

module.exports = {
	parseViewerPage: parseViewerPage,
	createViewer: createViewer,
	attr: attr
};
