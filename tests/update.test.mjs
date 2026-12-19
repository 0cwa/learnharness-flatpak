import test from 'node:test';
import assert from 'node:assert/strict';
import { prepare } from '../scripts/update-learnharness-appimage.mjs';

const url = v => `https://github.com/amosblomqvist/learnharness/releases/download/v${v}/LearnHarness-${v}-x86_64.AppImage`;
const yaml = `        url: ${url('0.9.2')}\n        sha256: ${'a'.repeat(64)}\n`;
const xml = '<releases>\n    <release version="0.9.2" date="2026-12-17"/>\n  </releases>';
const candidate = v => ({
  tag_name: 'v' + v, published_at: '2026-12-18T12:00:00Z',
  assets: [{browser_download_url: url(v), digest: 'sha256:' + 'b'.repeat(64)}],
});
test('bump pin and release history together and converge', () => {
  const release = candidate('0.10.0');
  const next = prepare(yaml, xml, release);
  assert(next.xml.includes('date="2026-12-18"'));
  assert(next.xml.includes('version="0.9.2"'));
  assert.deepEqual(prepare(next.yaml, next.xml, release), {version:'0.10.0'});
});
test('reject replaced assets, downgrades, wrong URLs and incomplete releases', () => {
  const valid = candidate('1.0.0');
  for (const release of [candidate('0.9.2'), candidate('0.8.9'), {...valid, prerelease:true},
    {...valid, assets:[]}, {...valid, assets:candidate('1.0.1').assets},
    {...valid, assets:[{browser_download_url:url('1.0.0')}]}]) {
    assert.throws(() => prepare(yaml, xml, release));
  }
});
