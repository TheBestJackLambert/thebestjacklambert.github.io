#!/bin/sh
# Copy the built résumé into the site.
#
# MainSite/resume.pdf is a published copy of main.pdf from the Resume repo. It
# is a copy because GitHub Pages serves this repo and nothing else, so the PDF
# has to physically live here. A copy that is updated by hand is a copy that
# goes stale, and this one had drifted six months behind before anyone noticed.
#
# The Resume repo is private, so a workflow in this repo cannot fetch it: the
# raw URL 404s without credentials. Rather than put a personal access token in
# CI to move one PDF, the sync runs locally, off the pre-commit hook in
# tools/hooks. If the résumé repo is ever made public, this becomes a two-line
# GitHub Action and this script can go.
#
# Usage:
#   tools/sync-resume.sh            # look for ../Resume/main.pdf
#   RESUME_PDF=/path/to.pdf tools/sync-resume.sh
#
# Never fails the build. A missing résumé repo is normal on a machine that only
# has the site checked out, and it must not block a commit.

set -eu

here=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
src=${RESUME_PDF:-"$here/../Resume/main.pdf"}
dest="$here/MainSite/resume.pdf"

if [ ! -f "$src" ]; then
  echo "sync-resume: no résumé at $src, leaving the published copy alone" >&2
  exit 0
fi

if [ -f "$dest" ] && cmp -s "$src" "$dest"; then
  echo "sync-resume: already current"
  exit 0
fi

# A résumé supplied directly can be newer than the last local build.
# An explicit RESUME_PDF always takes precedence, including for a rollback.
if [ -z "${RESUME_PDF:-}" ] && [ "$dest" -nt "$src" ]; then
  echo "sync-resume: keeping the newer site PDF. Set RESUME_PDF to override." >&2
  exit 0
fi

cp "$src" "$dest"
echo "sync-resume: updated MainSite/resume.pdf from $src ($(wc -c < "$dest" | tr -d ' ') bytes)"
