# Changelog

What changed in each version, newest first.

## December 26, 2026

Steadier, clearer and faster to load. Points for each event have not changed.

### Changed results

- **Impossible heights are caught.** 5 feet 70 inches, or 130 inches, with a 40 inch waist was shown as 0.30 and passing. It now asks you to check the numbers.

### Changed

- **Nothing jumps while you type or drag.** The slider used to move up and down on phones as the advice above it changed length, and headings moved when the first score appeared.
- **Half a time says what is missing.** With only minutes or seconds typed, it asks for the other. The step buttons count from the minutes you typed instead of replacing them, and ":45" is 45 seconds.
- **Small phones.** The step buttons stay on the same row at 360 pixels, the title fits on one line, and the filters in Standards are wide enough to read.
- **Clearer edges.** Boxes, menus and buttons stand out more in both themes.
- **Everything exempt.** The empty score bar is hidden, because there is no total.
- **Printing.** Pages print in dark ink on white from either theme, without the sliders and buttons.
- **Phone toolbar.** The browser's own bar matches the theme.

### Accessibility

- Screen readers no longer hear a score of 100 before anything is entered. They do hear entry errors, the waist to height result, and whether copying worked.
- Keyboard focus stays in place when a pressed button goes away, and no longer hides under the tab bar.
- The sliders can be seen in Windows contrast themes.
- Turning on reduced motion stops the sky right away, without reloading.
- With JavaScript off, the page says so instead of staying blank.

### Fixed

- Pressing "Copy results" twice no longer cuts "Copied" short, and the text box shown when copying is blocked no longer comes back by itself.

### Performance

| | December 25 | December 26 |
| --- | --- | --- |
| Downloaded before first use, gzipped | 71.8 kB | 42.5 kB |
| First paint on a slow phone | 1.21 s | 0.93 s |
| Longest freeze while loading on a slow phone | 375 ms | 170 ms |
| Work per second while idle | 4.4 ms | 4.2 ms |

- The font is cut down to the characters and weights used here, and the page waits up to 0.1 s for it so the text is laid out once.
- The build packs the scoresheets. `current.json` is still the only file to edit.
- The sky prepares only the characters it draws.
- Switching the theme no longer redraws every table in Standards.

Medians from one desktop computer. The slow phone is simulated, with a processor 6 times slower and a 200 kB/s connection.

## December 25, 2026, corrections

Some results can differ from before. They now follow SPFMAN 36-2905. Points for each event have not changed.

### Changed results

- **Waist to height is cut to two decimals, not rounded.** A 39.5 inch waist at 6 feet is 0.5486. That now counts as 0.54 and passes. It was shown as 0.55 and failed.
- **Partial assessments are rated Passing.** With an exempt component or the 2 km walk, a pass is no longer called Fit to Fight or Health Maintenance.
- **A ratio of 0.55 or more is no longer called a fail.** It leads to a body fat check, and the limits are shown: 26% for men and 36% for women.
- **Scaled totals round correctly.** With an exempt component, some totals showed 0.1 too low, such as 84.7 for 84.75. No pass or fail changes.

### Fixed

- At high altitude, a few run times were told to go "faster" to a slower time.
- The goal planner now says when the 2 km walk still has to be passed.
- The sunset countdown keeps up while the sky is paused or motion is reduced.
- The pause button is hidden when motion is reduced, because nothing moves.
- The standards check reports three kinds of damaged file that it used to crash on or accept.
- `npm run standards use` also lists a changed id, name or sources.

## December 25, 2026

A simpler, clearer look. Scoring has not changed: the same results give the same points.

### Added

- **Sunset and sunrise countdown.** Your base's label on the Earth shows the time to its next sunset or sunrise, such as "sunset in 4 h 12 m". Far northern bases show "polar night" or "midnight sun" when it applies. Narrow screens show only the name.
- **Sunlit air.** The edge of the Earth is blue by day, gold where day meets night, and a thin outline after dark.
- **Sun on the sea.** The water glints where it reflects the sun toward you. How much you see depends on the season and your base.
- **Your margin on each slider.** An amber bar shows how far past the minimum you are.
- **Tests for the sun times.**

### Changed

- **The Earth.** Land is one character and the sea is another, and the light shows in their brightness, so continents stand out. The sea is blue, Greenland and Antarctica are icy, and the outline no longer breaks up.
- **Layout.** The score is larger and centered over the Earth, and the form runs to the edge of the window.
- **Advice.** On wide screens, "17 s faster for 57.5 points" sits beside the number you typed. On smaller screens it is just below.
- **Empty score.** The 100.0 is only typed out until you enter a result, then the numerals turn solid.
- **Theme, pause and GitHub.** They moved to the bar beside the tabs, so they no longer cover the Earth. The theme control is now one button.
- **Slider labels.** "20:04 min" is now "20:04 minimum", because it read like minutes. Labels stay on screen on small phones.
- **Controls.** Number boxes are clearer, dividers are fainter, and the menus and scrollbar match the rest of the page.
- **Colors.** Blue is only ever the Earth. Green on the page means passing, and amber means you.

### Removed

- The `--` placeholders on empty events.
- "Enter a result to see your points", which appeared on every empty event.
- The strip of sky to the right of the form.

### Performance

| | December 24 | December 25 |
| --- | --- | --- |
| Time to draw a frame | 0.14 ms | 0.11 ms |
| Characters redrawn per frame | about 20 | about 22 |
| JavaScript and CSS, gzipped | 39.3 kB | 40.5 kB |

Frame times are averages from one desktop computer at 2000 by 1125, so yours will differ. No libraries, fonts or images were added to the page.

## December 24, 2026

The calculator, rebuilt from scratch.

- A live ASCII Earth with real day and night, orbits to scale and rare sights.
- Dark and light themes.
- On phones, the score stays at the top of the screen while you enter results.
- Waist to height is rated as Fit to Fight, Health Maintenance or Health Concern.
- Every scoring number is kept in one file, `src/standards/current.json`, and checked on each build.
- React, Tailwind and the animation libraries were replaced with Preact and plain CSS.
- A new pixel runner icon.
