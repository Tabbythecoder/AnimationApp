# Contributing to AnimationApp

## Start with an issue

Search [existing issues](https://github.com/Tabbythecoder/AnimationApp/issues) and describe the workflow, impact and expected result. Use a sample from Learn or a synthetic scene. Keep private projects, paths, recordings and credentials out of reports.

Follow the [development guide](docs/development.md) to set up the editor. Create one branch per issue from the latest main.

```sh
git fetch origin
git switch --no-track -c fix/123-short-description origin/main
```

Keep editing available offline, preserve older projects and reuse the existing project model, history and renderer. Preserve both upstream submodule histories.

## Test the change

Run `./build-web.sh` and `npm test` on Linux. Some additional checks use Pillow and desktop-file-validate.

| Area | Additional checks |
| --- | --- |
| UI | Exercise keyboard and mouse controls and resize the window. |
| Masks | Test the Worker and fallback paths with the same input. |
| Performance | Compare the same scene, resolution and backend. Include slower results and check output fidelity. |
| Packaging | Run `bash tests/all.sh` and verify the [installed editor](docs/development.md#linux-packages). The full suite includes `bash tests/package.sh`. |

## Submit for review

Stage specific files. Review `git diff --cached` and `git diff --cached --check`. Exclude private media, unlicensed assets, secrets, local handoffs, dependencies, model weights, caches and build output.

Push the branch and open a pull request with `Closes #123`, test results and known limitations. Wait for CI and the project owner's review. Force pushes, merges and releases require owner approval.

## Prepare a release

Update the semantic version and [changelog](CHANGELOG.md) in a reviewed PR. Verify installation, shortcuts, save and reopen, MP4 export and uninstall on real systems. Review [distribution rights](THIRD_PARTY.md).

After merge, find the successful Checks run on main. Within the seven-day artifact retention window, run **Actions → Prepare draft release** on main with that run ID. The workflow checks the commit and checksums, then prepares a draft tagged with the package version. Versions with a suffix are marked as prereleases. Confirm the installers, media source archive and checksum files before the owner publishes.
