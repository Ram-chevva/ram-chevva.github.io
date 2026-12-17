# Ramm Chevva, personal site

Plain HTML, CSS and JavaScript. There is nothing to build: edit a file, push, and the site updates.

## Publish on GitHub Pages

1. On GitHub, create a **public** repository named exactly `ram-chevva.github.io`.
2. Put everything in this folder at the top level of that repository and push.
3. In the repository, open Settings, then Pages. Under "Build and deployment", choose "Deploy from a branch", then `main` and `/ (root)`.
4. After a minute or two the site is live at https://ram-chevva.github.io

## Use your own domain later

1. In Settings, then Pages, enter the domain under "Custom domain". GitHub shows the DNS records it needs.
2. Add those records at the company where you bought the domain.
3. Tick "Enforce HTTPS" once it becomes available.
4. Replace `https://ram-chevva.github.io` with your domain in the `og:image` line near the top of each HTML file.

## Preview on your own computer

Opening the files directly will not run the 3D parts. Start a small server in this folder instead:

    python3 -m http.server 8000

Then open http://localhost:8000

## Where things are

| File | What it holds |
|---|---|
| `index.html`, `research.html`, `lab.html`, `cv.html` | The pages. All the text is here. |
| `assets/img/photo.png` | Your portrait, used exactly as supplied. |
| `assets/css/site.css` | Design. Colors are at the top, one "tone" per page and project. |
| `assets/js/crystal.js` | The live crystal on the home page |
| `assets/js/chain.js` | The vibrating chain |
| `assets/js/kappa.js` | The conductivity chart and its data |
| `assets/js/pipeline.js` | Research: the training-loop demo |
| `assets/js/csp.js` | Research: the structure-prediction demo |
| `assets/js/magnets.js` | Research: the spin demo for magnets |
| `assets/js/figures.js` | Research: the carbon-nitride crystals and the lattice limit plot |
| `assets/js/cost.js` | Research: FC2 and FC3 and what they cost |
| `assets/js/fc.js` | Phonon lab: the FC2 and FC3 energy curve |
| `assets/js/site.js` | A few lines shared by every page |

Email and Google Scholar icon links are ready but switched off. Search for "Add these when you are ready" at the bottom of each page.

The menu and footer are repeated in each HTML file, so change them in all four.

## Third-party files

three.js (MIT license) and the Mona Sans typeface (SIL Open Font License). The icons in `assets/img/icons` are from Font Awesome Free (CC BY 4.0). Each license is included beside its files. The GitHub, LinkedIn, ORCID and Google Scholar marks belong to their owners and are used here only to link to my profiles.
