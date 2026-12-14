import test from 'node:test';
import assert from 'node:assert/strict';
import { PRODUCTS } from './catalog.ts';
import {
  CAMERA_PRESETS,
  HERO_3D_SHOWCASE_ITEMS,
  SCROLL_STORY_ACTS,
  computeScrollStoryState,
  getCameraPreset,
  getExplodedLayersForKind,
  resolveFurniture3DKind,
} from './studio3d.ts';

test('resolveFurniture3DKind maps every sample catalog item and custom seller category cleanly', () => {
  const sampleKinds = PRODUCTS.map((product) => resolveFurniture3DKind(product));
  assert.equal(sampleKinds.length, PRODUCTS.length);
  assert.equal(resolveFurniture3DKind(PRODUCTS[0]), 'dining-chair');
  assert.equal(resolveFurniture3DKind(PRODUCTS[1]), 'dining-table');
  assert.equal(resolveFurniture3DKind(PRODUCTS[2]), 'platform-bed');
  assert.equal(resolveFurniture3DKind(PRODUCTS[3]), 'boucle-sofa');
  assert.equal(resolveFurniture3DKind(PRODUCTS[4]), 'credenza');
  assert.equal(resolveFurniture3DKind(PRODUCTS[11]), 'king-bed');

  assert.equal(
    resolveFurniture3DKind({
      id: 'seller-custom-1',
      category: 'Tables',
      name: 'Batangas Narra Coffee Table',
    }),
    'coffee-table'
  );
  assert.equal(
    resolveFurniture3DKind({
      id: 'seller-custom-2',
      category: 'Desks',
      name: 'Quezon Study Desk',
    }),
    'writing-desk'
  );
});

test('camera presets, hero showcase items, and exploded layer breakdowns are well-formed', () => {
  assert.equal(CAMERA_PRESETS.length, 4);
  assert.equal(getCameraPreset('three-quarter').id, 'three-quarter');
  assert.equal(getCameraPreset('top').id, 'top');

  for (const item of HERO_3D_SHOWCASE_ITEMS) {
    assert.ok(PRODUCTS.some((p) => p.id === item.productId), `Missing product ${item.productId}`);
  }

  for (const product of PRODUCTS) {
    const kind = resolveFurniture3DKind(product);
    const layers = getExplodedLayersForKind(kind);
    assert.equal(layers.length, 4);
  }
});

test('computeScrollStoryState transitions smoothly across all 4 acts and clamps inputs', () => {
  assert.equal(SCROLL_STORY_ACTS.length, 4);

  const start = computeScrollStoryState(-0.5);
  assert.equal(start.progress, 0);
  assert.equal(start.frameIndex, 1);
  assert.equal(start.activeActIndex, 0);
  assert.equal(start.explodeFactor, 0);
  assert.equal(start.turntableYaw, 0);

  const stage2 = computeScrollStoryState(0.38);
  assert.equal(stage2.activeActIndex, 1);
  assert.ok(stage2.explodeFactor > 0.1 && stage2.explodeFactor <= 0.45);
  assert.ok(stage2.turntableYaw > 0.5);
  assert.ok(stage2.elevationOffset > 0);

  const stage3 = computeScrollStoryState(0.68);
  assert.equal(stage3.activeActIndex, 2);
  assert.ok(stage3.explodeFactor > 0.45 && stage3.explodeFactor < 0.86);

  const stage4End = computeScrollStoryState(1.4);
  assert.equal(stage4End.progress, 1);
  assert.equal(stage4End.frameIndex, 180);
  assert.equal(stage4End.activeActIndex, 3);
  assert.equal(stage4End.explodeFactor, 1);
  assert.ok(stage4End.turntableYaw > 3.0);
});


