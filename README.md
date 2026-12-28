# SEES 3540 Geographic Visualization: student map gallery

A static site with no build step. GitHub Pages serves it at the organization's root address.

Students are shown by initials. Don't put full names in the data, project ids, image filenames or images.

## Add a project

1. Make the images: `python tools/make_images.py <project-id> <snapshot.png>` (needs Pillow). Ids are the year and a number, such as `2027-01`.
2. Add a record to `projects` in `data/projects.json`, using the `w` and `h` the script prints.
   - `people`: `repo` links to that student's portfolio in this organization, `url` links anywhere else, and initials alone have no link.
   - `final`: `false` marks a course assignment rather than a final project.
3. Add each student to `students` in the same file.

New years, themes and map types appear in the filters automatically.

## Remove or correct a student's work

Edit or delete their records in `data/projects.json` and delete the matching files in `img/full`, `img/card` and `img/tile`.

## Preview

`python -m http.server 8000`, then open http://localhost:8000.
