import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTimberPlaceholderDataUri,
  mapAssetKeyFromPath,
  resolveSafeImageSrc,
} from './media.ts';

test('mapAssetKeyFromPath extracts bundled asset filenames from legacy paths', () => {
  assert.equal(
    mapAssetKeyFromPath('/src/assets/images/chair_sculpted_oak_1796118534633.jpg'),
    'chair_sculpted_oak_1796118534633.jpg'
  );
  assert.equal(
    mapAssetKeyFromPath('/images/hero_furnicart_living_1796118534419.jpg?v=2'),
    'hero_furnicart_living_1796118534419.jpg'
  );
  assert.equal(mapAssetKeyFromPath('/images/nonexistent.jpg'), null);
  assert.equal(mapAssetKeyFromPath(''), null);
});

test('buildTimberPlaceholderDataUri emits sanitized inline SVG data URI', () => {
  const uri = buildTimberPlaceholderDataUri('<script>Narra Chair</script>', '#9E4B2B', 'invalid');
  assert.ok(uri.startsWith('data:image/svg+xml;charset=utf-8,'));
  const decoded = decodeURIComponent(uri.replace('data:image/svg+xml;charset=utf-8,', ''));
  assert.ok(!decoded.includes('<script>'));
  assert.ok(decoded.includes('scriptNarra Chair/script'));
  assert.ok(decoded.includes('#9E4B2B'));
  assert.ok(decoded.includes('#4F2117'));
});

test('resolveSafeImageSrc prefers bundled module mapping, then primary URL, then fallback SVG', () => {
  const resolver = (key: string) => `/dist/assets/${key}`;

  assert.equal(
    resolveSafeImageSrc('/src/assets/images/sofa_cream_boucle_1796118535387.jpg', resolver),
    '/dist/assets/sofa_cream_boucle_1796118535387.jpg'
  );
  assert.equal(
    resolveSafeImageSrc('https://cdn.example.com/chair.jpg', resolver),
    'https://cdn.example.com/chair.jpg'
  );
  assert.ok(
    resolveSafeImageSrc(undefined, resolver, undefined, 'Writing Desk').startsWith(
      'data:image/svg+xml;charset=utf-8,'
    )
  );
});
