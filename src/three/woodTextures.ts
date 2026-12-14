import * as THREE from 'three';
import { getSpeciesById, type TreeSpecies, type TreeSpeciesId } from '../shared/catalog.ts';

export interface WoodTextureSet {
  map: THREE.CanvasTexture;
}

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) {
    return { r: 166, g: 75, b: 42 };
  }
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function mixChannel(a: number, b: number, t: number): number {
  return Math.max(0, Math.min(255, Math.round(a + (b - a) * t)));
}

export function createWoodTextureSet(
  speciesOrId: TreeSpeciesId | TreeSpecies,
  maxAnisotropy = 2
): WoodTextureSet {
  const species = typeof speciesOrId === 'string' ? getSpeciesById(speciesOrId) : speciesOrId;
  const speciesId = species.id;
  const size = 128;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const albedoCtx = albedoCanvas.getContext('2d')!;

  const base = hexToRgb(species.toneHex);
  const grain = hexToRgb(species.grainHex);
  const rand = createRng(
    speciesId.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 17)
  );

  albedoCtx.fillStyle = `rgb(${base.r}, ${base.g}, ${base.b})`;
  albedoCtx.fillRect(0, 0, size, size);

  if (speciesId === 'kawayan') {
    const stripCount = 6;
    const stripWidth = size / stripCount;
    for (let i = 0; i < stripCount; i++) {
      const shade = 0.9 + rand() * 0.18;
      const r = Math.min(255, Math.round(base.r * shade));
      const g = Math.min(255, Math.round(base.g * shade));
      const b = Math.min(255, Math.round(base.b * shade));
      albedoCtx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      albedoCtx.fillRect(i * stripWidth, 0, stripWidth - 1, size);

      for (let f = 0; f < 8; f++) {
        const fx = i * stripWidth + rand() * (stripWidth - 2);
        albedoCtx.fillStyle = `rgba(${grain.r}, ${grain.g}, ${grain.b}, 0.22)`;
        albedoCtx.fillRect(fx, 0, 1, size);
      }

      const nodeY = ((i * 41 + 22) % (size - 20)) + 10;
      albedoCtx.fillStyle = `rgba(${grain.r}, ${grain.g}, ${grain.b}, 0.65)`;
      albedoCtx.fillRect(i * stripWidth, nodeY, stripWidth, 2);
    }
  } else {
    const streakCount = speciesId === 'kamagong' ? 42 : 52;
    const waveAmp = speciesId === 'narra' || speciesId === 'acacia' ? 5 : 3.2;

    for (let s = 0; s < streakCount; s++) {
      const startX = rand() * size;
      const width =
        speciesId === 'kamagong'
          ? 1.5 + rand() * 4
          : speciesId === 'acacia'
            ? 1 + rand() * 3
            : 1 + rand() * 2.2;
      const mixAmt = speciesId === 'kamagong' ? 0.35 + rand() * 0.5 : 0.22 + rand() * 0.42;
      const alpha = speciesId === 'kamagong' ? 0.45 + rand() * 0.32 : 0.22 + rand() * 0.3;

      const sr = mixChannel(base.r, grain.r, mixAmt);
      const sg = mixChannel(base.g, grain.g, mixAmt);
      const sb = mixChannel(base.b, grain.b, mixAmt);

      albedoCtx.strokeStyle = `rgba(${sr}, ${sg}, ${sb}, ${alpha})`;
      albedoCtx.lineWidth = width;

      const phase = rand() * Math.PI * 2;
      const freq = 0.03 + rand() * 0.04;

      albedoCtx.beginPath();
      for (let y = 0; y <= size; y += 16) {
        const x = startX + Math.sin(y * freq + phase) * waveAmp;
        if (y === 0) {
          albedoCtx.moveTo(x, y);
        } else {
          albedoCtx.lineTo(x, y);
        }
      }
      albedoCtx.stroke();
    }

    for (let p = 0; p < 80; p++) {
      const px = rand() * size;
      const py = rand() * size;
      const ph = 3 + rand() * 8;
      albedoCtx.fillStyle = `rgba(${grain.r}, ${grain.g}, ${grain.b}, 0.16)`;
      albedoCtx.fillRect(px, py, 1, ph);
    }
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = Math.min(2, maxAnisotropy);
  map.needsUpdate = true;

  return { map };
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const gradient = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.06,
    size / 2,
    size / 2,
    size * 0.48
  );
  gradient.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
  gradient.addColorStop(0.45, 'rgba(0, 0, 0, 0.25)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
