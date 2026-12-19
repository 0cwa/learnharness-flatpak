import { readFileSync, writeFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { pathToFileURL } from 'node:url';

const id = 'io.github._0cwa.LearnHarness';
const upstream = 'amosblomqvist/learnharness';
const manifest = id + '.yml';
const metadata = id + '.metainfo.xml';
const url = v => `https://github.com/${upstream}/releases/download/v${v}/LearnHarness-${v}-x86_64.AppImage`;

export function prepare(yaml, xml, release) {
  const versions = [...xml.matchAll(/<release version="(\d+\.\d+\.\d+)" date="[^"]+"\/>/g)];
  const current = versions[0][1];
  const pins = [...yaml.matchAll(/^        url: (.+)\n        sha256: ([a-f0-9]{64})$/gm)];
  assert.equal(pins.length, 1);
  assert.equal(pins[0][1], url(current));
  if (!release) return {version: current};
  assert(!release.draft && !release.prerelease);
  assert.match(release.tag_name, /^v\d+\.\d+\.\d+$/);
  const version = release.tag_name.slice(1);
  const assets = release.assets.filter(a => a.browser_download_url === url(version));
  assert.equal(assets.length, 1, 'Expected one official Linux x86_64 AppImage');
  assert.match(assets[0].digest, /^sha256:[a-f0-9]{64}$/);
  const digest = assets[0].digest.slice(7);
  if (version === current) {
    assert.equal(digest, pins[0][2], 'Existing release changed digest');
    return {version};
  }
  const old = current.split('.').map(Number);
  const delta = version.split('.').map((n,i) => Number(n) - old[i]).find(Boolean);
  assert(delta > 0, 'Refusing downgrade');
  const date = new Date(release.published_at).toISOString().slice(0,10);
  return {
    version,
    yaml: yaml.replace(url(current), url(version)).replace(pins[0][2], digest),
    xml: xml.replace('<releases>', `<releases>\n    <release version="${version}" date="${date}"/>`),
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const read = path => readFileSync(path, 'utf8');
  const release = process.argv[2] ? JSON.parse(read(process.argv[2])) : undefined;
  const result = prepare(read(manifest), read(metadata), release);
  if (result.yaml) {
    writeFileSync(manifest, result.yaml);
    writeFileSync(metadata, result.xml);
  }
  console.log(result.version);
}
