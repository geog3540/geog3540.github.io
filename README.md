# SEES 3540 Geographic Visualization: student map gallery

A static site with no build step. GitHub Pages serves it at the organization's root address.

Students are shown by initials. Don't put full names in the data, project ids, image filenames or images.

## Add a project

1. Make the images: `python tools/make_images.py <project-id> <snapshot.png>` (needs Pillow). Ids are the year and a number, such as `2027-01`. This also rebuilds the year's timeline sheet, `img/tile/<year>.webp`, which must hold exactly the maps listed for that year.
2. Add a record to `projects` in `data/projects.json`, using the `w` and `h` the script prints.
   - `people`: `repo` links to that student's portfolio in this organization, `url` links anywhere else, and initials alone have no link.
   - `final`: `true` for a final project, `false` for a map made during the course. Course maps appear smaller, after the final projects.
   - `topics`: two to five lowercase topics for the word cloud. Reuse existing topics where you can; the cloud shows the 60 or so most common topics, and search and the map viewer reach the rest.
3. Add each student to `students` in the same file.

New years, themes and map types appear in the filters automatically.

Use these map types in `"technique"`, so that the filter stays consistent: choropleth, proportional symbols (graduated symbols included), dot map, flow map, isarithmic, multivariate, coordinated views (linked maps and charts), small multiples, animated map, raster, cartogram, network, 3D map, story map, other. A flow map drawn over symbols or a choropleth is only a flow map. For a bivariate map or a self-organizing map, use multivariate and set `"method"` to "bivariate" or "self-organizing map".

## Choose the featured maps

[EVALUATION.md](EVALUATION.md) has the map evaluation criteria, the selection rules and the page's design principles. Set `"featured"` to a number on the projects to feature; the number is the position on the page, starting at 1. Then remake the map's images from the original snapshot with `--featured` added to the command above; without it, the larger featured card looks blurry. For suggestions, put two raters' scores in `review/` (never committed) and run `python tools/pick_featured.py`.

## Remove or correct a student's work

Edit or delete their records in `data/projects.json` and delete the matching files in `img/full` and `img/card`, then rebuild that year's timeline sheet: `python -c "import sys; sys.path.insert(0, 'tools'); from make_images import sheet; sheet(2027)"`.

## Preview

`python -m http.server 8000`, then open http://localhost:8000.
