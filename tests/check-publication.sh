#!/usr/bin/env bash
set -euo pipefail
id=io.github._0cwa.LearnHarness
case ${1:-} in
  source)
    python3 scripts/check-pages-artifact-contract.py
    node scripts/update-learnharness-appimage.mjs
    node --test tests/update.test.mjs
    sh -n startlearnharness
    bash -n tests/check-publication.sh
    ;;
  installed)
    [[ $# == 2 && -f $2 ]]
    if flatpak info --user "$id" >/dev/null 2>&1; then
      echo 'Use a clean account without LearnHarness installed.' >&2
      exit 1
    fi
    flatpak install --user --noninteractive --bundle "$2"
    trap 'flatpak uninstall --user --noninteractive "$id"' EXIT
    bash "$0" runtime
    ;;
  runtime)
    flatpak info --user --show-metadata "$id" | python3 scripts/check-flatpak-security.py
    # The direct Node probe bypasses Zypak, which normally sets its own preload.
    timeout 90 flatpak run --unset-env=LD_PRELOAD --user --command=sh "$id" -ec '
      cd /app/learnharness
      test ! -f resources/app-update.yml
      test -x /app/bin/startlearnharness
      command -v zypak-wrapper
      grep -aq "auto-update: Flatpak" resources/app.asar
      export ELECTRON_RUN_AS_NODE=1
      exec ./learnharness --input-type=module -
    ' < tests/runtime.mjs
    ;;
  *) exit 2 ;;
esac
