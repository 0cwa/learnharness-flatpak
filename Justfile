id := "io.github._0cwa.LearnHarness"

build:
    flatpak-builder --force-clean --install-deps-from=flathub --repo=repo builddir {{id}}.yml

build-bundle: build
    flatpak build-bundle repo learnharness-x86_64.flatpak {{id}} master --runtime-repo=https://flathub.org/repo/flathub.flatpakrepo

check:
    bash tests/check-publication.sh source
