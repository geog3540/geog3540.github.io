# How maps are evaluated and displayed

This guide decides which maps get the most prominent places in the gallery. It judges the map as shown (the snapshot and its short description), not the student or the course grade.

## Map evaluation criteria

Rate each criterion from 0 to 4: 0 absent, 1 weak, 2 adequate, 3 strong, 4 excellent. Multiply by the weight and divide by 4 for a total out of 100.

| Criterion | Weight | What a strong map does |
|---|---|---|
| Question and message | 20 | Asks a specific geographic question, and the pattern on the map answers it |
| Map type and data | 20 | Uses a technique that suits the data: rates rather than raw counts in choropleths, symbols for totals, arrows for flows, a sensible unit of analysis |
| Symbols, classes and color | 15 | Uses a color scheme that matches the data (sequential, diverging, qualitative or bivariate), readable classes, and distinct symbols with little overlap |
| Visual hierarchy | 15 | Puts the data first, keeps the basemap and borders quiet, and fills the frame well |
| Legend and labels | 10 | Can be read without the author: legend, units, meaningful names, no raw field names or stray values |
| Depth | 10 | Goes beyond one plain map through comparison, coordinated views, change over time, or an original method or dataset |
| Works as a snapshot | 10 | Reads clearly at gallery size, with no cropped content, blank areas or interface clutter |

Two raters should score the maps separately. Average the two totals, and look again at any map where they differ by more than 15 points.

## Choosing featured maps

**The instructor makes the final choice.** The current maps are the instructor's selection. To change them, set or remove `"featured"` on a project in `data/projects.json`. Its number is the position on the page, starting at 1.

**Order for variety.** Every three rows of three follow a row of two larger maps, and the last rows are filled evenly. Each row mixes subjects, places and map types, so that similar maps (such as two flow maps of migration or two maps of water quality) are not side by side and each card looks different from its neighbors.

The rules below produce suggestions to choose from. A map can be suggested when it is a final project, its project link works, and it scores 65 or more. Start from the highest score and apply these limits, so that the section represents the course and not only its strongest year:

1. Suggest nine maps, with one place reserved for the best-rated map from before 2022.
2. Use no more than two from the same year and no more than two on the same theme.
3. Use no more than three with the same main map type.
4. Break ties in favor of a year, theme or map type that is not yet represented.

`python tools/pick_featured.py` prints the suggestions from the two raters' files and leaves the instructor's selection alone. Add `--apply` to use the suggestions instead.

Featured maps are shown without scores or ranks. Within each year, final projects come first, then all flow maps, then the multivariate maps made with a self-organizing map (SOMVIS), then the other maps made during the course at a smaller size.

**Keep scores private.** They are assessments of student work. Save them in `review/`, which Git ignores, and never add them to `data/projects.json`.

## Design principles for the page

1. **Topics first, time always visible.** The page opens with a word cloud of topics. The year timeline sits directly below it and responds to every topic.
2. **Every word leads to maps.** The cloud lists the 60 or so most common topics; the rest can be found by search. Word size shows the number of maps. The contours behind the words show the same number, counted again for each selection.
3. **Stable positions.** Words and tiles never move when a reader makes a selection. They only brighten or dim, so the reader keeps their place.
4. **Maps carry the color.** The page itself is deep blue, white and one gold. Outside the course title and the logos, gold means "selected" or "act here".
5. **Prominence is earned and shared.** Featured maps are chosen by the instructor, informed by the evaluation above.
6. **Show the whole map.** Snapshots are never cropped in the gallery, because legends and extents are part of the map.
7. **Nothing depends on hovering or color alone.** Every topic, year and map can be reached by keyboard and touch, and selections are also stated in text.
