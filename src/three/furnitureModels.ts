import * as THREE from 'three';
import type { Furniture3DKind } from '../shared/studio3d.ts';

export type PartRole =
  | 'wood'
  | 'wood-accent'
  | 'cushion'
  | 'cord'
  | 'metal'
  | 'brass'
  | 'ceramic';

export interface StudioMaterialPalette {
  wood: THREE.MeshStandardMaterial;
  woodAccent: THREE.MeshStandardMaterial;
  cushion: THREE.MeshStandardMaterial;
  cord: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  ceramic: THREE.MeshStandardMaterial;
}

export function createStudioMaterialPalette(): StudioMaterialPalette {
  return {
    wood: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.44,
      metalness: 0.04,
    }),
    woodAccent: new THREE.MeshStandardMaterial({
      color: 0xd4cab9,
      roughness: 0.5,
      metalness: 0.04,
    }),
    cushion: new THREE.MeshStandardMaterial({
      color: 0x332420,
      roughness: 0.88,
      metalness: 0.02,
    }),
    cord: new THREE.MeshStandardMaterial({
      color: 0x241714,
      roughness: 0.88,
      metalness: 0.02,
    }),
    metal: new THREE.MeshStandardMaterial({
      color: 0x241714,
      roughness: 0.36,
      metalness: 0.82,
    }),
    brass: new THREE.MeshStandardMaterial({
      color: 0xd29c46,
      roughness: 0.28,
      metalness: 0.88,
    }),
    ceramic: new THREE.MeshStandardMaterial({
      color: 0x4f2117,
      roughness: 0.36,
      metalness: 0.06,
    }),
  };
}

export function disposeMaterialPalette(palette: StudioMaterialPalette): void {
  Object.values(palette).forEach((mat) => mat.dispose());
}

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  const r = Math.min(radius, width * 0.45, height * 0.45);
  const hw = width / 2;
  const hh = height / 2;
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return shape;
}

function createBeveledPlankGeometry(
  width: number,
  height: number,
  depth: number,
  radius = 0.025,
  bevel = 0.012
): THREE.ExtrudeGeometry {
  const innerW = Math.max(0.02, width - bevel * 2);
  const innerD = Math.max(0.02, depth - bevel * 2);
  const innerH = Math.max(0.01, height - bevel * 2);
  const shape = createRoundedRectShape(innerW, innerD, radius);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerH,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 3,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}

function addPart(
  group: THREE.Group,
  geometry: THREE.BufferGeometry,
  palette: StudioMaterialPalette,
  role: PartRole,
  position: [number, number, number],
  explodeOffset: [number, number, number],
  rotation: [number, number, number] = [0, 0, 0]
): THREE.Mesh {
  const materialMap: Record<PartRole, THREE.MeshStandardMaterial> = {
    wood: palette.wood,
    'wood-accent': palette.woodAccent,
    cushion: palette.cushion,
    cord: palette.cord,
    metal: palette.metal,
    brass: palette.brass,
    ceramic: palette.ceramic,
  };
  const mesh = new THREE.Mesh(geometry, materialMap[role]);
  mesh.position.set(position[0], position[1], position[2]);
  mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
  mesh.userData = {
    partRole: role,
    basePos: new THREE.Vector3(position[0], position[1], position[2]),
    explodeOffset: new THREE.Vector3(explodeOffset[0], explodeOffset[1], explodeOffset[2]),
  };
  group.add(mesh);
  return mesh;
}

function buildCeramicVase(
  group: THREE.Group,
  palette: StudioMaterialPalette,
  pos: [number, number, number],
  explodeOffset: [number, number, number],
  scale = 1
): void {
  const points = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.045 * scale, 0),
    new THREE.Vector2(0.072 * scale, 0.08 * scale),
    new THREE.Vector2(0.062 * scale, 0.16 * scale),
    new THREE.Vector2(0.03 * scale, 0.21 * scale),
    new THREE.Vector2(0.036 * scale, 0.24 * scale),
    new THREE.Vector2(0.025 * scale, 0.24 * scale),
  ];
  const geo = new THREE.LatheGeometry(points, 14);
  addPart(group, geo, palette, 'ceramic', pos, explodeOffset);
}

function buildLoungeChair(group: THREE.Group, palette: StudioMaterialPalette): void {
  const legGeo = new THREE.CylinderGeometry(0.026, 0.018, 0.56, 10);
  const backLegGeo = new THREE.CylinderGeometry(0.026, 0.018, 0.72, 10);

  // Legs
  addPart(group, legGeo, palette, 'wood-accent', [-0.34, 0.27, 0.28], [-0.14, -0.08, 0.12], [0.1, 0, 0.06]);
  addPart(group, legGeo, palette, 'wood-accent', [0.34, 0.27, 0.28], [0.14, -0.08, 0.12], [0.1, 0, -0.06]);
  addPart(group, backLegGeo, palette, 'wood-accent', [-0.34, 0.34, -0.26], [-0.14, -0.08, -0.12], [-0.18, 0, 0.05]);
  addPart(group, backLegGeo, palette, 'wood-accent', [0.34, 0.34, -0.26], [0.14, -0.08, -0.12], [-0.18, 0, -0.05]);

  // Timber frame & sculpted armrests
  const seatRail = createBeveledPlankGeometry(0.72, 0.055, 0.62, 0.03, 0.01);
  addPart(group, seatRail, palette, 'wood', [0, 0.31, 0.02], [0, 0.03, 0], [-0.08, 0, 0]);

  const armCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.36, 0.52, -0.28),
    new THREE.Vector3(-0.36, 0.56, 0.02),
    new THREE.Vector3(-0.35, 0.53, 0.32),
  ]);
  const armGeoL = new THREE.TubeGeometry(armCurveL, 12, 0.032, 7, false);
  addPart(group, armGeoL, palette, 'wood', [0, 0, 0], [-0.22, 0.14, 0]);

  const armCurveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.36, 0.52, -0.28),
    new THREE.Vector3(0.36, 0.56, 0.02),
    new THREE.Vector3(0.35, 0.53, 0.32),
  ]);
  const armGeoR = new THREE.TubeGeometry(armCurveR, 12, 0.032, 7, false);
  addPart(group, armGeoR, palette, 'wood', [0, 0, 0], [0.22, 0.14, 0]);

  // Brass joinery pins
  const pinGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.05, 10);
  addPart(group, pinGeo, palette, 'brass', [-0.36, 0.53, 0.28], [-0.32, 0.16, 0.08], [0, 0, Math.PI / 2]);
  addPart(group, pinGeo, palette, 'brass', [0.36, 0.53, 0.28], [0.32, 0.16, 0.08], [0, 0, Math.PI / 2]);

  // Cushions
  const seatCushion = createBeveledPlankGeometry(0.64, 0.14, 0.58, 0.06, 0.025);
  addPart(group, seatCushion, palette, 'cushion', [0, 0.41, 0.04], [0, 0.28, 0.12], [-0.08, 0, 0]);

  const backCushion = createBeveledPlankGeometry(0.62, 0.42, 0.14, 0.06, 0.025);
  addPart(group, backCushion, palette, 'cushion', [0, 0.65, -0.22], [0, 0.34, -0.22], [-0.22, 0, 0]);
}

function buildDiningChair(group: THREE.Group, palette: StudioMaterialPalette): void {
  const frontLegGeo = new THREE.CylinderGeometry(0.02, 0.014, 0.45, 10);
  const backPostGeo = new THREE.CylinderGeometry(0.021, 0.015, 0.84, 10);

  addPart(group, frontLegGeo, palette, 'wood-accent', [-0.22, 0.225, 0.2], [-0.1, -0.06, 0.1]);
  addPart(group, frontLegGeo, palette, 'wood-accent', [0.22, 0.225, 0.2], [0.1, -0.06, 0.1]);
  addPart(group, backPostGeo, palette, 'wood-accent', [-0.22, 0.42, -0.2], [-0.1, -0.04, -0.1], [-0.08, 0, 0]);
  addPart(group, backPostGeo, palette, 'wood-accent', [0.22, 0.42, -0.2], [0.1, -0.04, -0.1], [-0.08, 0, 0]);

  // Apron rails
  const sideRail = new THREE.BoxGeometry(0.03, 0.045, 0.4);
  addPart(group, sideRail, palette, 'wood', [-0.22, 0.41, 0], [-0.16, 0.06, 0]);
  addPart(group, sideRail, palette, 'wood', [0.22, 0.41, 0], [0.16, 0.06, 0]);

  // Woven matte black cord seat
  const cordFrame = createBeveledPlankGeometry(0.47, 0.036, 0.43, 0.02, 0.008);
  addPart(group, cordFrame, palette, 'wood', [0, 0.45, 0], [0, 0.14, 0]);

  const cordPad = createBeveledPlankGeometry(0.41, 0.028, 0.37, 0.015, 0.006);
  addPart(group, cordPad, palette, 'cord', [0, 0.468, 0], [0, 0.28, 0.06]);

  // Steam-bent backrest rail
  const backCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.27, 0.66, -0.14),
    new THREE.Vector3(-0.24, 0.77, -0.22),
    new THREE.Vector3(0, 0.81, -0.25),
    new THREE.Vector3(0.24, 0.77, -0.22),
    new THREE.Vector3(0.27, 0.66, -0.14),
  ]);
  const backGeo = new THREE.TubeGeometry(backCurve, 14, 0.032, 7, false);
  addPart(group, backGeo, palette, 'wood', [0, 0, 0], [0, 0.34, -0.18]);
}

function buildDiningTable(group: THREE.Group, palette: StudioMaterialPalette): void {
  const legGeo = new THREE.CylinderGeometry(0.036, 0.022, 0.76, 10);
  addPart(group, legGeo, palette, 'wood-accent', [-0.72, 0.36, 0.34], [-0.14, -0.1, 0.1], [0.08, 0, 0.1]);
  addPart(group, legGeo, palette, 'wood-accent', [0.72, 0.36, 0.34], [0.14, -0.1, 0.1], [0.08, 0, -0.1]);
  addPart(group, legGeo, palette, 'wood-accent', [-0.72, 0.36, -0.34], [-0.14, -0.1, -0.1], [-0.08, 0, 0.1]);
  addPart(group, legGeo, palette, 'wood-accent', [0.72, 0.36, -0.34], [0.14, -0.1, -0.1], [-0.08, 0, -0.1]);

  // Recessed apron frame
  const apronLong = new THREE.BoxGeometry(1.42, 0.065, 0.035);
  addPart(group, apronLong, palette, 'wood-accent', [0, 0.68, 0.3], [0, 0.05, 0.12]);
  addPart(group, apronLong, palette, 'wood-accent', [0, 0.68, -0.3], [0, 0.05, -0.12]);

  const pinGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.04, 10);
  addPart(group, pinGeo, palette, 'brass', [-0.68, 0.68, 0.3], [-0.18, 0.08, 0.18]);
  addPart(group, pinGeo, palette, 'brass', [0.68, 0.68, 0.3], [0.18, 0.08, 0.18]);

  // Twin solid plank tabletop
  const plankGeo = createBeveledPlankGeometry(1.78, 0.052, 0.42, 0.025, 0.01);
  addPart(group, plankGeo, palette, 'wood', [0, 0.745, 0.215], [0, 0.24, 0.06]);
  addPart(group, plankGeo, palette, 'wood', [0, 0.745, -0.215], [0, 0.24, -0.06]);

  buildCeramicVase(group, palette, [0.18, 0.77, 0.02], [0, 0.45, 0], 0.9);
}

function buildCoffeeTable(group: THREE.Group, palette: StudioMaterialPalette): void {
  const plinthGeo = createBeveledPlankGeometry(0.14, 0.27, 0.56, 0.02, 0.008);
  addPart(group, plinthGeo, palette, 'wood-accent', [-0.46, 0.135, 0], [-0.16, -0.06, 0]);
  addPart(group, plinthGeo, palette, 'wood-accent', [0.46, 0.135, 0], [0.16, -0.06, 0]);

  const stretcherGeo = new THREE.BoxGeometry(0.92, 0.04, 0.08);
  addPart(group, stretcherGeo, palette, 'wood-accent', [0, 0.22, 0], [0, 0.06, 0]);

  const slabGeo = createBeveledPlankGeometry(1.36, 0.075, 0.72, 0.045, 0.015);
  addPart(group, slabGeo, palette, 'wood', [0, 0.305, 0], [0, 0.22, 0]);

  const bookGeo = createBeveledPlankGeometry(0.28, 0.036, 0.2, 0.01, 0.004);
  addPart(group, bookGeo, palette, 'cushion', [-0.28, 0.36, 0.05], [-0.08, 0.38, 0.04], [0, 0.18, 0]);
  buildCeramicVase(group, palette, [0.28, 0.34, -0.04], [0.06, 0.42, -0.04], 0.75);
}

function buildBoucleSofa(group: THREE.Group, palette: StudioMaterialPalette): void {
  const legGeo = new THREE.CylinderGeometry(0.024, 0.016, 0.18, 12);
  addPart(group, legGeo, palette, 'metal', [-0.88, 0.09, 0.34], [-0.12, -0.08, 0.08]);
  addPart(group, legGeo, palette, 'metal', [0.88, 0.09, 0.34], [0.12, -0.08, 0.08]);
  addPart(group, legGeo, palette, 'metal', [-0.88, 0.09, -0.34], [-0.12, -0.08, -0.08]);
  addPart(group, legGeo, palette, 'metal', [0.88, 0.09, -0.34], [0.12, -0.08, -0.08]);

  // Timber perimeter rail & side arms
  const baseRail = createBeveledPlankGeometry(1.94, 0.075, 0.84, 0.035, 0.012);
  addPart(group, baseRail, palette, 'wood', [0, 0.21, 0], [0, 0.03, 0]);

  const armTimber = createBeveledPlankGeometry(0.09, 0.34, 0.82, 0.03, 0.01);
  addPart(group, armTimber, palette, 'wood', [-0.94, 0.4, 0], [-0.22, 0.14, 0]);
  addPart(group, armTimber, palette, 'wood', [0.94, 0.4, 0], [0.22, 0.14, 0]);

  const backRail = createBeveledPlankGeometry(1.88, 0.38, 0.07, 0.02, 0.01);
  addPart(group, backRail, palette, 'wood-accent', [0, 0.44, -0.38], [0, 0.12, -0.18]);

  // 3 Seat cushions + 3 Back pillows
  const seatGeo = createBeveledPlankGeometry(0.58, 0.16, 0.72, 0.055, 0.022);
  addPart(group, seatGeo, palette, 'cushion', [-0.59, 0.33, 0.03], [-0.1, 0.28, 0.14]);
  addPart(group, seatGeo, palette, 'cushion', [0, 0.33, 0.03], [0, 0.32, 0.14]);
  addPart(group, seatGeo, palette, 'cushion', [0.59, 0.33, 0.03], [0.1, 0.28, 0.14]);

  const backPillowGeo = createBeveledPlankGeometry(0.57, 0.34, 0.16, 0.055, 0.022);
  addPart(group, backPillowGeo, palette, 'cushion', [-0.58, 0.56, -0.25], [-0.1, 0.44, -0.16], [-0.14, 0, 0]);
  addPart(group, backPillowGeo, palette, 'cushion', [0, 0.56, -0.25], [0, 0.48, -0.16], [-0.14, 0, 0]);
  addPart(group, backPillowGeo, palette, 'cushion', [0.58, 0.56, -0.25], [0.1, 0.44, -0.16], [-0.14, 0, 0]);

  const accentPillow = createBeveledPlankGeometry(0.26, 0.24, 0.1, 0.04, 0.018);
  addPart(group, accentPillow, palette, 'ceramic', [-0.73, 0.5, -0.06], [-0.18, 0.5, 0.08], [-0.12, 0.35, -0.12]);
}

function buildBed(group: THREE.Group, palette: StudioMaterialPalette, isKing: boolean): void {
  const width = isKing ? 1.62 : 1.38;
  const plinth = createBeveledPlankGeometry(width - 0.18, 0.14, 1.84, 0.02, 0.008);
  addPart(group, plinth, palette, 'wood-accent', [0, 0.07, 0.04], [0, -0.06, 0]);

  const platform = createBeveledPlankGeometry(width, 0.075, 2.02, 0.03, 0.01);
  addPart(group, platform, palette, 'wood', [0, 0.18, 0], [0, 0.06, 0]);

  const headboard = createBeveledPlankGeometry(width + 0.06, 0.62, 0.075, 0.03, 0.012);
  addPart(group, headboard, palette, 'wood', [0, 0.51, -0.96], [0, 0.24, -0.22]);

  if (isKing) {
    const slatGeo = new THREE.BoxGeometry(0.055, 0.44, 0.03);
    for (let i = -3; i <= 3; i++) {
      addPart(group, slatGeo, palette, 'wood-accent', [i * 0.21, 0.56, -0.91], [i * 0.03, 0.3, -0.26]);
    }
  }

  // Mattress & bolster pillows
  const mattress = createBeveledPlankGeometry(width - 0.14, 0.22, 1.84, 0.06, 0.024);
  addPart(group, mattress, palette, 'cushion', [0, 0.33, 0.04], [0, 0.32, 0.1]);

  const duvet = createBeveledPlankGeometry(width - 0.12, 0.07, 1.18, 0.04, 0.02);
  addPart(group, duvet, palette, 'ceramic', [0, 0.43, 0.36], [0, 0.48, 0.18]);

  const pillowW = isKing ? 0.62 : 0.52;
  const pillowGeo = createBeveledPlankGeometry(pillowW, 0.1, 0.34, 0.045, 0.02);
  addPart(group, pillowGeo, palette, 'cushion', [-width * 0.24, 0.48, -0.68], [-0.08, 0.52, -0.06], [0.16, 0, 0]);
  addPart(group, pillowGeo, palette, 'cushion', [width * 0.24, 0.48, -0.68], [0.08, 0.52, -0.06], [0.16, 0, 0]);
}

function buildCredenza(group: THREE.Group, palette: StudioMaterialPalette): void {
  const legGeo = new THREE.CylinderGeometry(0.018, 0.014, 0.2, 12);
  addPart(group, legGeo, palette, 'metal', [-0.72, 0.1, 0.18], [-0.1, -0.08, 0.06]);
  addPart(group, legGeo, palette, 'metal', [0.72, 0.1, 0.18], [0.1, -0.08, 0.06]);
  addPart(group, legGeo, palette, 'metal', [-0.72, 0.1, -0.18], [-0.1, -0.08, -0.06]);
  addPart(group, legGeo, palette, 'metal', [0.72, 0.1, -0.18], [0.1, -0.08, -0.06]);

  const baseFrame = new THREE.BoxGeometry(1.52, 0.03, 0.4);
  addPart(group, baseFrame, palette, 'metal', [0, 0.21, 0], [0, -0.03, 0]);

  // Main carcass
  const bottomSlab = createBeveledPlankGeometry(1.62, 0.045, 0.46, 0.02, 0.008);
  addPart(group, bottomSlab, palette, 'wood', [0, 0.25, 0], [0, 0.04, 0]);
  const topSlab = createBeveledPlankGeometry(1.64, 0.048, 0.48, 0.025, 0.01);
  addPart(group, topSlab, palette, 'wood', [0, 0.69, 0], [0, 0.28, 0]);

  const sidePanel = new THREE.BoxGeometry(0.045, 0.42, 0.44);
  addPart(group, sidePanel, palette, 'wood-accent', [-0.78, 0.47, 0], [-0.2, 0.12, 0]);
  addPart(group, sidePanel, palette, 'wood-accent', [0.78, 0.47, 0], [0.2, 0.12, 0]);
  const backPanel = new THREE.BoxGeometry(1.56, 0.42, 0.03);
  addPart(group, backPanel, palette, 'wood-accent', [0, 0.47, -0.21], [0, 0.12, -0.16]);

  // Tambour slatted door strips across front
  const slatGeo = new THREE.BoxGeometry(0.032, 0.39, 0.024);
  for (let i = -9; i <= 9; i++) {
    if (Math.abs(i) === 0 || Math.abs(i) === 5) continue;
    addPart(group, slatGeo, palette, 'wood', [i * 0.072, 0.47, 0.215], [i * 0.012, 0.16, 0.26]);
  }

  buildCeramicVase(group, palette, [-0.42, 0.715, 0], [-0.08, 0.48, 0], 0.88);
}

function buildNightstand(group: THREE.Group, palette: StudioMaterialPalette): void {
  const legGeo = new THREE.CylinderGeometry(0.02, 0.014, 0.2, 12);
  addPart(group, legGeo, palette, 'wood-accent', [-0.21, 0.1, 0.16], [-0.08, -0.06, 0.06]);
  addPart(group, legGeo, palette, 'wood-accent', [0.21, 0.1, 0.16], [0.08, -0.06, 0.06]);
  addPart(group, legGeo, palette, 'wood-accent', [-0.21, 0.1, -0.16], [-0.08, -0.06, -0.06]);
  addPart(group, legGeo, palette, 'wood-accent', [0.21, 0.1, -0.16], [0.08, -0.06, -0.06]);

  const carcase = createBeveledPlankGeometry(0.54, 0.38, 0.42, 0.04, 0.012);
  addPart(group, carcase, palette, 'wood', [0, 0.39, 0], [0, 0.08, 0]);

  const drawerFront = createBeveledPlankGeometry(0.46, 0.14, 0.03, 0.015, 0.006);
  addPart(group, drawerFront, palette, 'wood-accent', [0, 0.46, 0.215], [0, 0.12, 0.26]);

  const pullBar = new THREE.BoxGeometry(0.14, 0.018, 0.025);
  addPart(group, pullBar, palette, 'metal', [0, 0.46, 0.238], [0, 0.12, 0.34]);

  // Accent bedside lamp
  buildCeramicVase(group, palette, [0.11, 0.58, -0.02], [0.04, 0.36, 0], 0.65);
  const shadeGeo = new THREE.CylinderGeometry(0.065, 0.11, 0.12, 20, 1, false);
  addPart(group, shadeGeo, palette, 'cushion', [0.11, 0.78, -0.02], [0.04, 0.48, 0]);
}

function buildWritingDesk(group: THREE.Group, palette: StudioMaterialPalette): void {
  const legGeo = new THREE.CylinderGeometry(0.024, 0.016, 0.73, 10);
  addPart(group, legGeo, palette, 'wood-accent', [-0.66, 0.36, 0.26], [-0.14, -0.08, 0.08], [0.06, 0, 0.08]);
  addPart(group, legGeo, palette, 'wood-accent', [0.66, 0.36, 0.26], [0.14, -0.08, 0.08], [0.06, 0, -0.08]);
  addPart(group, legGeo, palette, 'wood-accent', [-0.66, 0.36, -0.26], [-0.14, -0.08, -0.08], [-0.06, 0, 0.08]);
  addPart(group, legGeo, palette, 'wood-accent', [0.66, 0.36, -0.26], [0.14, -0.08, -0.08], [-0.06, 0, -0.08]);

  const drawerBox = createBeveledPlankGeometry(0.56, 0.11, 0.5, 0.018, 0.006);
  addPart(group, drawerBox, palette, 'wood-accent', [-0.32, 0.65, 0], [-0.1, 0.06, 0.18]);
  addPart(group, drawerBox, palette, 'wood-accent', [0.32, 0.65, 0], [0.1, 0.06, 0.18]);

  const knobGeo = new THREE.SphereGeometry(0.016, 12, 12);
  addPart(group, knobGeo, palette, 'brass', [-0.32, 0.65, 0.26], [-0.1, 0.06, 0.28]);
  addPart(group, knobGeo, palette, 'brass', [0.32, 0.65, 0.26], [0.1, 0.06, 0.28]);

  const topSlab = createBeveledPlankGeometry(1.48, 0.048, 0.68, 0.025, 0.01);
  addPart(group, topSlab, palette, 'wood', [0, 0.74, 0], [0, 0.24, 0]);

  const folio = createBeveledPlankGeometry(0.32, 0.025, 0.22, 0.01, 0.004);
  addPart(group, folio, palette, 'ceramic', [-0.35, 0.778, 0.05], [-0.06, 0.42, 0.05], [0, 0.12, 0]);
}

function buildBookshelf(group: THREE.Group, palette: StudioMaterialPalette): void {
  const uprightGeo = createBeveledPlankGeometry(0.045, 1.62, 0.34, 0.015, 0.006);
  addPart(group, uprightGeo, palette, 'wood-accent', [-0.42, 0.81, 0], [-0.2, 0, 0]);
  addPart(group, uprightGeo, palette, 'wood-accent', [0.42, 0.81, 0], [0.2, 0, 0]);

  const shelfGeo = createBeveledPlankGeometry(0.94, 0.036, 0.36, 0.018, 0.008);
  const shelfHeights = [0.16, 0.52, 0.88, 1.24, 1.54];
  shelfHeights.forEach((y, idx) => {
    addPart(group, shelfGeo, palette, 'wood', [0, y, 0], [0, (idx - 2) * 0.09, 0.14]);
  });

  // Brass lock pins
  const pinGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.06, 10);
  addPart(group, pinGeo, palette, 'brass', [-0.45, 0.88, 0.1], [-0.32, 0.06, 0.14], [0, 0, Math.PI / 2]);
  addPart(group, pinGeo, palette, 'brass', [0.45, 0.88, 0.1], [0.32, 0.06, 0.14], [0, 0, Math.PI / 2]);

  // Studio books & ceramic
  const bookGeo = new THREE.BoxGeometry(0.045, 0.22, 0.18);
  addPart(group, bookGeo, palette, 'metal', [-0.22, 1.01, 0.02], [-0.06, 0.12, 0.26]);
  addPart(group, bookGeo, palette, 'ceramic', [-0.16, 1.0, 0.02], [-0.04, 0.12, 0.28], [0, 0, -0.08]);
  addPart(group, bookGeo, palette, 'cushion', [-0.1, 1.01, 0.02], [-0.02, 0.12, 0.26]);

  buildCeramicVase(group, palette, [0.22, 0.54, 0], [0.06, 0.02, 0.26], 0.72);
}

function buildBarStool(group: THREE.Group, palette: StudioMaterialPalette): void {
  const legGeo = new THREE.CylinderGeometry(0.02, 0.014, 0.65, 10);
  addPart(group, legGeo, palette, 'wood-accent', [-0.17, 0.32, 0.14], [-0.1, -0.06, 0.08], [0.08, 0, 0.08]);
  addPart(group, legGeo, palette, 'wood-accent', [0.17, 0.32, 0.14], [0.1, -0.06, 0.08], [0.08, 0, -0.08]);
  addPart(group, legGeo, palette, 'wood-accent', [-0.17, 0.32, -0.14], [-0.1, -0.06, -0.08], [-0.08, 0, 0.08]);
  addPart(group, legGeo, palette, 'wood-accent', [0.17, 0.32, -0.14], [0.1, -0.06, -0.08], [-0.08, 0, -0.08]);

  const footrest = new THREE.BoxGeometry(0.36, 0.022, 0.024);
  addPart(group, footrest, palette, 'metal', [0, 0.22, 0.15], [0, 0.04, 0.16]);
  addPart(group, footrest, palette, 'metal', [0, 0.22, -0.15], [0, 0.04, -0.16]);

  const seatGeo = createBeveledPlankGeometry(0.46, 0.055, 0.34, 0.045, 0.014);
  addPart(group, seatGeo, palette, 'wood', [0, 0.66, 0], [0, 0.24, 0]);

  const wedgeGeo = new THREE.BoxGeometry(0.04, 0.015, 0.02);
  addPart(group, wedgeGeo, palette, 'brass', [-0.14, 0.69, 0], [-0.14, 0.36, 0]);
  addPart(group, wedgeGeo, palette, 'brass', [0.14, 0.69, 0], [0.14, 0.36, 0]);
}

export function buildFurnitureModel(
  kind: Furniture3DKind,
  palette: StudioMaterialPalette
): THREE.Group {
  const rawGroup = new THREE.Group();

  switch (kind) {
    case 'lounge-chair':
      buildLoungeChair(rawGroup, palette);
      break;
    case 'dining-chair':
      buildDiningChair(rawGroup, palette);
      break;
    case 'dining-table':
      buildDiningTable(rawGroup, palette);
      break;
    case 'coffee-table':
      buildCoffeeTable(rawGroup, palette);
      break;
    case 'boucle-sofa':
      buildBoucleSofa(rawGroup, palette);
      break;
    case 'platform-bed':
      buildBed(rawGroup, palette, false);
      break;
    case 'king-bed':
      buildBed(rawGroup, palette, true);
      break;
    case 'credenza':
      buildCredenza(rawGroup, palette);
      break;
    case 'nightstand':
      buildNightstand(rawGroup, palette);
      break;
    case 'writing-desk':
      buildWritingDesk(rawGroup, palette);
      break;
    case 'bookshelf':
      buildBookshelf(rawGroup, palette);
      break;
    case 'bar-stool':
      buildBarStool(rawGroup, palette);
      break;
  }

  // Normalize dimensions to fit consistently on studio stage with bottom-center grounded at y = 0
  const box = new THREE.Box3().setFromObject(rawGroup);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const targetMax =
    kind === 'boucle-sofa' || kind === 'dining-table' || kind === 'king-bed' || kind === 'platform-bed'
      ? 1.72
      : kind === 'credenza' || kind === 'coffee-table' || kind === 'writing-desk'
        ? 1.62
        : 1.38;
  const scaleFactor = targetMax / maxDim;

  const wrapper = new THREE.Group();
  rawGroup.scale.setScalar(scaleFactor);
  rawGroup.position.set(
    -center.x * scaleFactor,
    -box.min.y * scaleFactor,
    -center.z * scaleFactor
  );
  wrapper.add(rawGroup);

  return wrapper;
}

export function applyExplodeFactor(group: THREE.Object3D, explodeFactor: number): void {
  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const basePos = obj.userData?.basePos as THREE.Vector3 | undefined;
    const offset = obj.userData?.explodeOffset as THREE.Vector3 | undefined;
    if (!basePos || !offset) return;
    obj.position.set(
      basePos.x + offset.x * explodeFactor,
      basePos.y + offset.y * explodeFactor,
      basePos.z + offset.z * explodeFactor
    );
  });
}

export function disposeFurnitureGroup(group: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry) {
      geometries.add(obj.geometry);
    }
  });
  geometries.forEach((geo) => geo.dispose());
}
