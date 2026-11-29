# QA tooling (not published: excluded in `_config.yml`)

All scripts are read-only against the site and expect it served under the GitHub Pages
project path. Playwright is not a project dependency: pass the path of an existing install.

```
node tests/serve.cjs . 8765                      # site at http://127.0.0.1:8765/EduardoPalacios/
python -I -B tests/check_static.py               # paths, srcset, fragments, IDs, 25 slides, SEO, JSON-LD graph, WebP, fonts
node tests/e2e-regression.cjs <playwright> <out> [chromium|firefox|webkit]   # 6 sizes, dialogs, galleries, motion
node tests/e2e-v3.cjs <playwright> <out> [browsers]  # CRM mobile, tour pause, menu, motion control, portraits
node tests/e2e-anchors-seo.cjs <playwright> [browsers]  # anchors with content-visibility, CLS, CV, SEO
node tests/e2e-v4.cjs <playwright> [browsers]       # V4: fonts, LCP/CLS, image weight, progress, active nav, footer
node tests/e2e-nav-restore.cjs <playwright> [browsers]  # hash load, reload/back-forward restore, manual scroll, bad hashes, keyboard, gallery, hover
node tests/e2e-showcase-autoplay.cjs <playwright> [browsers]  # tour: touch/wheel scroll, visibility, manual choice, resume, pause, focus, hidden, reduced, timers
node tests/e2e-mobile-hero.cjs <playwright> [browsers]  # hero 360–430px: lede + CTA in first screen, compact card, targets
node tests/e2e-v5.cjs <playwright> [browsers]       # V5: atmospheres, header tone, ambient motion governance, method narrative, case zoom, 360–430px, links/CV/SEO
node tests/contrast-pixels.cjs <playwright> <out> && python3 -I -B tests/contrast_pixels.py <out>  # WCAG AA on rendered pixels (gradients, images, translucent text); PORT=8766 to audit another build
node tests/a11y-audit.cjs <playwright>           # accessibility tree + DOM rules (axe-core not bundled)
node tests/perf-compare.cjs <playwright>         # needs a baseline build served on port 8766
```
