# MMM-DilbertThisDay

A [MagicMirror²](https://github.com/MagicMirrorOrg/MagicMirror) module that shows the Dilbert strip from **this calendar day in a past year** (this day in history). It is not a random strip.

Dilbert is a comic created by [Scott Adams](https://en.wikipedia.org/wiki/Scott_Adams). This module is a fork of [MMM-DailyDilbert](https://github.com/andrecarlucci/MMM-DailyDilbert).

Scott died on **January 13, 2026**, and dilbert.com no longer publishes a daily strip. This module fetches a dated page from [dilbert-viewer](https://dilbert-viewer.herokuapp.com/1994-04-24) (`https://dilbert-viewer.herokuapp.com/YYYY-MM-DD`) and reads the comic image, date, and title from that page. Dilbert ran **1989-04-16** through **2023-03-12**.

## How the date is chosen

The date is the MagicMirror machine's local month and day. The year is **not** random:

1. If `startYear` is set, that year is the preferred year (for example `1994`).
2. Otherwise the preferred year is **this year minus `yearOffset`**. The default offset is **32**, so December 5, 2026 prefers 1994.

**Sunday color strips are tried first** (`preferColor: true` by default). Dilbert weekdays are black and white; Sundays are color. Among Sundays, the module uses the preferred year if it is a Sunday, then older Sundays, then newer Sundays, always the same month and day. If no Sunday loads, it falls back to weekday years in that same order.

So December 5, 2026 with the default offset shows **1993-12-05** (a Sunday), not Monday 1994-12-05. Set `preferColor: false` to keep the exact preferred year even when it is a weekday.

If that exact date is missing (February 29 in a non-leap year, a date before the first strip, a date after the last strip, or a 404/500 from the viewer), the next candidate year is tried. The strip stays up until `updateInterval` elapses, then the same this-day date is fetched again. If the image URL fails in the browser, the next candidate year is tried. Color strips are shown without the invert filter used for weekday black-and-white art.

Set the Pi's timezone to `America/Chicago` if that is the calendar day you want. The module does not apply a fixed UTC offset.

This is a standalone module. It does not modify any other module.

No npm packages are required. Node 18 or newer provides the global `fetch` used by the helper.

## Installation

Clone this repository into your MagicMirror `modules` directory:

```bash
cd ~/MagicMirror/modules
git clone https://github.com/msimon360/MMM-DilbertThisDay.git
```

Add an entry to `config/config.js` when you want the module on screen. `bottom_bar` below is an example position only.

```js
{
    module: "MMM-DilbertThisDay",
    position: "bottom_bar", // example position only
    config: {
        updateInterval: 36000000,
        scale: 100,
        showDate: true,
        showTitle: true,
        yearOffset: 32, // this day 32 years ago; Sundays (color) are tried first
        preferColor: true,
        // startYear: 1994 // optional: preferred year instead of yearOffset
    }
},
```

## Configuration

| Option | Default | Description |
| --- | --- | --- |
| `updateInterval` | `36000000` | How long to keep the strip, in milliseconds (10 hours). Values below `60000` are raised to `60000` (1 minute). |
| `scale` | `100` | Width of the strip as a percent. `100` is full width of the module region. |
| `showDate` | `true` | Show the publication date under the strip, for example `December 5, 1994`. |
| `showTitle` | `true` | Show the strip title when the viewer page includes one. |
| `yearOffset` | `32` | Preferred year is this calendar day **N years ago**. Ignored when `startYear` is set. |
| `startYear` | `null` | If set (for example `1994`), that year is preferred for this month and day. |
| `preferColor` | `true` | Try **Sunday color** strips first. Set `false` to use the preferred year even when it is a weekday. |

## Tests

Unit tests cover date selection and HTML parsing. A live script fetches **today's** this-day URL from the viewer:

```bash
npm test
node scripts/fetch-today.js
```

`scripts/fetch-today.js` prints the chosen `YYYY-MM-DD`, the viewer URL, and the parsed image. It does not need to run on the Pi.
