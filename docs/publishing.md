# Publishing on GitHub Pages

The repository has separate checks and publication workflows. Pushes to `main` and pull requests run numerical, Python, build and Chromium checks. Publication requires a manual run on `main`.

## Before publishing

Review the files under `public/` and the contents of the production build. Treat a Pages deployment as publicly accessible, even with a private source repository. GitHub Free requires a public repository for Pages. Confirm that the account or organisation supports Pages from a private repository and check the site visibility settings. A private repository can remain private while development continues.

Only `dist/` is packaged. The Vite build uses relative URLs for deployment at a project subpath. Keep research data and private experiments outside the web bundle.

## Release a reviewed revision

1. Make sure the intended revision and both workflow files are on GitHub in `main`.
2. Open **Settings → Pages** in the repository. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Open **Actions → Publish GRN Atlas → Run workflow**. Select **main** and confirm the run.
4. Wait for the checks and the publication job to finish. Approve the `github-pages` environment if a reviewer is required.
5. Follow the deployment URL in the run summary. The usual project address is `https://sthsci.github.io/GRN-Atlas/`. Check that a simulation runs, parameter changes update the chart, the Explore worker completes a small map and the browser console is clear.

For a later release, repeat steps 3–5. To revert a release, restore the desired source revision through normal review on `main`, then publish that revision. The workflow does not alter repository visibility.

## References

- [GitHub Pages availability and visibility](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site)
- [GitHub Pages custom workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
- [Playwright in continuous integration](https://playwright.dev/docs/ci)
