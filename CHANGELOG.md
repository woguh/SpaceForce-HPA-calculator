# Changelog

What changed in each version, newest first.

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
