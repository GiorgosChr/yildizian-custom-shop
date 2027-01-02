---
name: publish
description: Commit, push and publish the guitar site, check that the live site works, and make GitHub releases. Use when the owner asks to commit, push, publish, deploy, update the live site or make a release.
---

# Publish

Only when the owner asks. A push to `main` is public within about a minute. A release is a separate request.

1. **Test.** `node test.mjs`, then what the change touches from the `look` skill.
2. **README picture.** If the opening build or the look of the page changed, run `node .claude/skills/look/preview.mjs` and look at `preview.jpg`.
3. **Check what goes out.** `git status --short` and `git diff --stat`: no reference photos, personal details or local paths. `git config user.email` must be the GitHub no-reply address; a fresh clone doesn't have that setting and would publish a private one.
4. **Commit and push.** One short subject line and nothing else, like the commits before it.
5. **Wait for GitHub Pages:**

   ```sh
   for i in $(seq 30); do [ "$(gh api repos/GiorgosChr/yildizian-custom-shop/pages/builds/latest --jq '.status+" "+.commit')" = "built $(git rev-parse HEAD)" ] && echo live && break; sleep 4; done
   ```
6. **Check the live site.** The first command prints nothing when every file is up to date; GitHub's cache can lag by up to ten minutes.

   ```sh
   git ls-files index.html about.html style.css icon.svg js tex links presets preview.jpg | while read -r f; do curl -s "https://giorgoschr.github.io/yildizian-custom-shop/$f" | cmp -s - "$f" || echo "differs: $f"; done
   LIVE=1 node .claude/skills/look/page-test.mjs
   ```
7. **Release, if asked.** Take the next number after `gh release list`; the note is one line on what changed.

   ```sh
   gh release create vX.Y.Z --target "$(git rev-parse HEAD)" --title vX.Y.Z --notes "What changed."
   ```
