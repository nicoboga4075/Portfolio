---
paths:
  - "css/**/*.css"
---

# CSS

- Sizes in px, not rem or em.
- Never resize a heading with a class or a font-size to change its level: change its tag in the page. Never style or bring back the `.h1` to `.h6` classes (removed from `common.css`): style the heading tags or a class of its own. More broadly, never add a `font-size` to a rule whose selector names a heading tag or a class starting with `h1` to `h6` (`.x h3`, `h2 a`, `h2 + p`, `.h3`, `.h3-title`). The only exceptions are the existing design sizes of `css/app.css`: `.slider-text h1` and `.slider-text h2` (hero), `.resume-wrap h2` (resume timeline) and `.progress-wrap h3` (skill bars).
- Where each file loads: `css/common.css` on every page; `css/bootstrap.min.css` and `css/app.css` on the home and blog pages only; `css/standalone.css` on the light pages (policy, terms, coaching, 404, articles, projects), and on the blog page once an article is injected. A rule used by one page family goes in its own file, not in `common.css`; the styles of article content live only in `standalone.css`, never duplicated in `app.css`.
- Bootstrap is not loaded on the light pages: a partial shared by both kinds of page must not rely on Bootstrap classes (`d-flex`, `row`, `col-*`) for anything that matters, and the light pages re-implement what they need (`.card`, `.badge`, `.accordion`) in `standalone.css`.
- `css/bootstrap.min.css` is a customised build that also holds site rules (`.contact-section .box .icon`): grep it too before calling a class or id unused. The production build drops its rules, and those of `css/animate.min.css`, whose classes the site doesn't use (`minify-css.mjs`).
- Before moving or deleting a selector, check every page type in the built output (`.eleventy/`, preview build), not only the sources; a class may also be added at runtime by a plugin (`.owl-item`, `.owl-nav`).
- The colours come from the variables of `css/common.css` (`--primary`, `--secondary`, `--accent-color`...), in light and dark mode; the monochrome theme (`html.mono-mode`, after dark on the theme button) redefines each colour of the palette as the grey of the same luminance, so a new colour variable gets its grey there too.
- Never edit the vendored styles of `css/` (`owl.carousel.css` and the icon fonts `flaticon.css`, `icomoon.css`): they are replaced by a new download, with README.md updated (`update-docs` skill).
- Run `npm run lint:css` after a change. Run the WCAG contrast check (`wcag-contrast` skill) only when asked: after a colour change, say it hasn't been run.
