/**
 * Original articulated low-poly character models built from custom geometry
 * and joint-pivot groups, animated procedurally. No external assets.
 *
 * Character space: feet at y=0, facing +X, total height ~1.8 units.
 */

import * as THREE from 'three';

export type CharacterVariant = 'ren' | 'sada' | 'wayfinder' | 'iron' | 'lookout';

export interface CharacterRig {
  root: THREE.Group;
  body: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  foreL: THREE.Group;
  foreR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  shinL: THREE.Group;
  shinR: THREE.Group;
  scarf: THREE.Mesh[];
  sash: THREE.Mesh[];
  handSocket: THREE.Group;
  height: number;
  variant: CharacterVariant;
  dispose: () => void;
}

interface Look {
  cloth: number;
  clothDark: number;
  skin: number;
  hair: number;
  accent: number;
  armor: number;
  metal: number;
  height: number;
  scale: number;
  wide: number;
  scarf: boolean;
  hairStyle: 'topknot' | 'tied' | 'helmet' | 'hood' | 'bare';
  skirt: boolean;
  shoulderPlates: boolean;
  bellCharm: boolean;
  spear: boolean;
  heavy: boolean;
}

const LOOKS: Record<CharacterVariant, Look> = {
  ren: {
    cloth: 0x41597a, clothDark: 0x2c3c56, skin: 0xe8c8a2, hair: 0x1c1f28, accent: 0xd96a4a,
    armor: 0x3a4a5a, metal: 0xa8b2be, height: 1.82, scale: 1, wide: 1,
    scarf: true, hairStyle: 'tied', skirt: true, shoulderPlates: false, bellCharm: true, spear: false, heavy: false,
  },
  sada: {
    cloth: 0x3f4654, clothDark: 0x2a2e3c, skin: 0xd8b48e, hair: 0xb8bec6, accent: 0xe6b25a,
    armor: 0x40454e, metal: 0x8f959c, height: 1.95, scale: 1.06, wide: 1.22,
    scarf: false, hairStyle: 'topknot', skirt: true, shoulderPlates: true, bellCharm: true, spear: false, heavy: true,
  },
  wayfinder: {
    cloth: 0x6b5a48, clothDark: 0x4a3d30, skin: 0xd8b48e, hair: 0x2a2624, accent: 0xb07848,
    armor: 0x56483a, metal: 0x9aa0a8, height: 1.78, scale: 0.98, wide: 1.0,
    scarf: false, hairStyle: 'bare', skirt: false, shoulderPlates: false, bellCharm: false, spear: false, heavy: false,
  },
  iron: {
    cloth: 0x465058, clothDark: 0x30363e, skin: 0xd0aa86, hair: 0x20242a, accent: 0xa86a4a,
    armor: 0x3c424a, metal: 0x8d949c, height: 1.94, scale: 1.08, wide: 1.3,
    scarf: false, hairStyle: 'helmet', skirt: false, shoulderPlates: true, bellCharm: false, spear: false, heavy: true,
  },
  lookout: {
    cloth: 0x4c6552, clothDark: 0x33473c, skin: 0xe0bc96, hair: 0x2a2620, accent: 0xc47a52,
    armor: 0x40564a, metal: 0xa9b2b8, height: 1.7, scale: 0.92, wide: 0.95,
    scarf: false, hairStyle: 'hood', skirt: true, shoulderPlates: false, bellCharm: false, spear: true, heavy: false,
  },
};

function mat(color: number, opts: { rough?: number; metal?: number; flat?: boolean; emissive?: number; opacity?: number } = {}): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: opts.rough ?? 0.85,
    metalness: opts.metal ?? 0.05,
    flatShading: opts.flat ?? true,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissive ? 0.9 : 0,
    transparent: opts.opacity !== undefined,
    opacity: opts.opacity ?? 1,
  });
  return m;
}

/** Tapered faceted box: like a box but with top/bottom scaled — reads organic under flat shading. */
function taperBox(w: number, h: number, d: number, topScaleX = 0.8, topScaleZ = 0.85, botScaleX = 1, botScaleZ = 1): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d, 1, 1, 1);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const sx = y > 0 ? topScaleX : botScaleX;
    const sz = y > 0 ? topScaleZ : botScaleZ;
    pos.setX(i, pos.getX(i) * sx);
    pos.setZ(i, pos.getZ(i) * sz);
  }
  g.computeVertexNormals();
  return g;
}

/** Octagonal prism for sleeves / limbs. */
function prism(rTop: number, rBot: number, h: number, sides = 6): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(rTop, rBot, h, sides, 1);
}

function addMesh(parent: THREE.Object3D, geo: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

/**
 * Build a complete articulated character. Meshes use flat shading + vertex
 * colours via material colours for a cohesive low-poly painted look.
 */
export function buildCharacter(variant: CharacterVariant): CharacterRig {
  const look = LOOKS[variant];
  const s = look.scale;
  const h = look.height;
  const w = look.wide;
  const materials: THREE.Material[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const M = (color: number, opts?: Parameters<typeof mat>[1]) => {
    const m = mat(color, opts);
    materials.push(m);
    return m;
  };
  const G = (g: THREE.BufferGeometry) => {
    geometries.push(g);
    return g;
  };

  const mCloth = M(look.cloth);
  const mClothDark = M(look.clothDark);
  const mSkin = M(look.skin, { rough: 0.9 });
  const mHair = M(look.hair);
  const mAccent = M(look.accent, { rough: 0.75 });
  const mArmor = M(look.armor, { rough: 0.7 });
  const mMetal = M(look.metal, { metal: 0.55, rough: 0.4 });
  const mDark = M(0x101216, { rough: 0.95 });
  const mLeather = M(0x3a2c20, { rough: 0.9 });

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const hipY = 0.92 * s * (h / 1.82);

  // ---- Pelvis / belt
  const pelvis = new THREE.Group();
  pelvis.position.y = hipY;
  body.add(pelvis);
  addMesh(pelvis, G(taperBox(0.3 * w * s, 0.16 * s, 0.22 * w * s, 1, 1, 0.9, 0.9)), mClothDark, 0, 0, 0);
  addMesh(pelvis, G(new THREE.BoxGeometry(0.33 * w * s, 0.055 * s, 0.24 * w * s)), mLeather, 0, 0.05 * s, 0);
  addMesh(pelvis, G(new THREE.BoxGeometry(0.07 * s, 0.06 * s, 0.03 * s)), mMetal, 0.1 * s, 0.05 * s, 0.115 * w * s);

  // ---- Torso
  const torso = new THREE.Group();
  torso.position.y = 0.08 * s;
  pelvis.add(torso);
  const torsoH = 0.42 * s;
  addMesh(torso, G(taperBox(0.34 * w * s, torsoH, 0.22 * w * s, 1.12, 1.05, 0.82, 0.86)), mCloth, 0, torsoH * 0.5, 0);
  // Chest wrap / armour detail
  if (variant === 'ren') {
    // Layered travelling coat: asymmetric front lapel
    addMesh(torso, G(taperBox(0.16 * s, torsoH * 0.85, 0.03 * s, 0.8, 1, 1.15, 1)), mClothDark, 0.06 * s, torsoH * 0.48, 0.118 * w * s);
    addMesh(torso, G(new THREE.BoxGeometry(0.07 * s, torsoH * 0.95, 0.025 * s)), mAccent, -0.08 * s, torsoH * 0.48, 0.122 * w * s);
    // Shoulder pauldron on sword side
    addMesh(torso, G(taperBox(0.16 * s, 0.09 * s, 0.2 * w * s, 0.7, 0.8)), mArmor, 0.2 * w * s, torsoH * 0.96, 0);
    // small travelling pouch
    addMesh(pelvis, G(new THREE.BoxGeometry(0.1 * s, 0.11 * s, 0.07 * s)), mLeather, -0.17 * w * s, -0.02 * s, 0.04 * s);
  } else if (variant === 'sada') {
    // Heavier layered cuirass with lamellar bands
    addMesh(torso, G(taperBox(0.38 * w * s, torsoH * 0.92, 0.25 * w * s, 1.1, 1.02, 0.86, 0.9)), mArmor, 0, torsoH * 0.5, 0);
    for (let i = 0; i < 3; i++) {
      addMesh(torso, G(new THREE.BoxGeometry(0.34 * w * s, 0.035 * s, 0.26 * w * s)), mMetal, 0, torsoH * (0.25 + i * 0.2), 0);
    }
    // Wide sash with bell-keeper's gold accent
    addMesh(pelvis, G(new THREE.BoxGeometry(0.36 * w * s, 0.09 * s, 0.26 * w * s)), mAccent, 0, 0.03 * s, 0);
    // A weathered bell token on the chest
    addMesh(torso, G(new THREE.CylinderGeometry(0.045 * s, 0.06 * s, 0.09 * s, 6)), mAccent, 0.1 * s, torsoH * 0.72, 0.13 * w * s);
    // Heavy layered shoulder plates
    for (const side of [-1, 1]) {
      addMesh(torso, G(taperBox(0.2 * s, 0.1 * s, 0.25 * w * s, 0.62, 0.72)), mArmor, side * 0.24 * w * s, torsoH * 0.98, 0);
      addMesh(torso, G(taperBox(0.15 * s, 0.08 * s, 0.22 * w * s, 0.7, 0.8)), mArmor, side * 0.3 * w * s, torsoH * 0.84, 0);
    }
  } else if (variant === 'iron') {
    // Iron Guard: big riveted breastplate + skirt plates
    addMesh(torso, G(taperBox(0.42 * w * s, torsoH * 0.95, 0.27 * w * s, 1.06, 1.0, 0.85, 0.9)), mArmor, 0, torsoH * 0.5, 0);
    addMesh(torso, G(new THREE.BoxGeometry(0.3 * w * s, 0.04 * s, 0.29 * w * s)), mMetal, 0, torsoH * 0.68, 0);
    for (const side of [-1, 1]) {
      addMesh(torso, G(taperBox(0.22 * s, 0.13 * s, 0.27 * w * s, 0.6, 0.72)), mArmor, side * 0.26 * w * s, torsoH * 0.98, 0);
    }
    // Tassets
    for (const side of [-1, 1]) {
      addMesh(pelvis, G(taperBox(0.15 * s, 0.26 * s, 0.2 * w * s, 1, 1, 0.82, 0.86)), mArmor, side * 0.14 * w * s, -0.14 * s, 0);
    }
  } else if (variant === 'lookout') {
    // Lookout: light poncho, signal horn slung on back, a long staff/spear
    addMesh(torso, G(taperBox(0.42 * w * s, torsoH * 0.86, 0.26 * w * s, 0.72, 0.78)), mClothDark, 0, torsoH * 0.46, 0);
    addMesh(torso, G(new THREE.BoxGeometry(0.32 * s, 0.05 * s, 0.02 * s)), mAccent, 0, torsoH * 0.66, 0.125 * w * s);
    // signal horn
    addMesh(torso, G(new THREE.CylinderGeometry(0.03 * s, 0.07 * s, 0.24 * s, 6)), mAccent, -0.1 * s, torsoH * 0.45, -0.16 * w * s);
  } else {
    // Wayfinder: light soldier — chest strap, half-cape
    addMesh(torso, G(taperBox(0.36 * w * s, torsoH * 0.9, 0.24 * w * s, 1.06, 1.0, 0.85, 0.88)), mArmor, 0, torsoH * 0.5, 0);
    addMesh(torso, G(new THREE.BoxGeometry(0.05 * s, torsoH * 1.02, 0.03 * s)), mLeather, 0, torsoH * 0.48, 0.125 * w * s);
  }

  // ---- Scarf / sash cloth tails (animated in CharacterAnimator)
  const scarf: THREE.Mesh[] = [];
  if (look.scarf) {
    const neck = new THREE.Group();
    neck.position.y = torsoH + 0.02 * s;
    torso.add(neck);
    addMesh(neck, G(new THREE.TorusGeometry(0.11 * s, 0.045 * s, 5, 10)), mAccent, 0, 0, 0).rotation.x = Math.PI / 2;
    for (let i = 0; i < 3; i++) {
      const seg = addMesh(neck, G(taperBox(0.11 * s - i * 0.015, 0.24 * s, 0.025 * s, 0.85, 1, 1, 1)), i === 2 ? mAccent : mAccent, -0.12 * s - i * 0.02, -0.06 * s - i * 0.2 * s, -0.06 * s - i * 0.04 * s);
      seg.geometry.translate(0, -0.12 * s, 0);
      scarf.push(seg);
    }
  }

  const sash: THREE.Mesh[] = [];
  if (look.skirt) {
    // Split robe skirt panels around the hips
    const skirtMat = variant === 'sada' ? mArmor : mClothDark;
    for (const side of [-1, 1]) {
      const panel = addMesh(pelvis, G(taperBox(0.17 * w * s, 0.36 * s, 0.03 * s, 1, 1, 1.35, 1)), skirtMat, side * 0.1 * w * s, -0.2 * s, 0.03 * s);
      panel.geometry.translate(0, -0.18 * s, 0);
      sash.push(panel);
    }
    const back = addMesh(pelvis, G(taperBox(0.28 * w * s, 0.34 * s, 0.03 * s, 1, 1, 1.2, 1)), skirtMat, 0, -0.19 * s, -0.1 * w * s);
    back.geometry.translate(0, -0.17 * s, 0);
    sash.push(back);
  }

  // ---- Head
  const head = new THREE.Group();
  head.position.y = torsoH + 0.13 * s;
  torso.add(head);
  addMesh(head, G(new THREE.CylinderGeometry(0.055 * s, 0.07 * s, 0.1 * s, 6)), mSkin, 0, -0.09 * s, 0); // neck
  const skull = addMesh(head, G(new THREE.IcosahedronGeometry(0.135 * s, 1)), mSkin, 0, 0.06 * s, 0);
  skull.scale.set(1, 1.1, 0.95);
  // Face features for readability at 2.5D: brow shadow + eyes
  addMesh(head, G(new THREE.BoxGeometry(0.02 * s, 0.03 * s, 0.08 * s)), mDark, 0.115 * s, 0.06 * s, 0.05 * s);
  addMesh(head, G(new THREE.BoxGeometry(0.02 * s, 0.03 * s, 0.08 * s)), mDark, 0.115 * s, 0.06 * s, -0.05 * s);
  // Hair by style
  if (look.hairStyle === 'tied') {
    addMesh(head, G(new THREE.SphereGeometry(0.145 * s, 7, 5, 0, Math.PI * 2, 0, Math.PI * 0.58)), mHair, -0.012 * s, 0.075 * s, 0);
    // tied-back hair tail
    const tail = addMesh(head, G(taperBox(0.07 * s, 0.3 * s, 0.07 * s, 0.55, 0.7)), mHair, -0.17 * s, -0.03 * s, 0);
    tail.rotation.z = 0.35;
    addMesh(head, G(new THREE.TorusGeometry(0.045 * s, 0.014 * s, 4, 8)), mAccent, -0.15 * s, 0.09 * s, 0).rotation.x = Math.PI / 2;
    // headband tails
    addMesh(head, G(taperBox(0.03 * s, 0.2 * s, 0.02 * s, 0.8, 1)), mAccent, -0.15 * s, -0.04 * s, 0.06 * s).rotation.z = 0.3;
  } else if (look.hairStyle === 'topknot') {
    addMesh(head, G(new THREE.SphereGeometry(0.15 * s, 7, 5, 0, Math.PI * 2, 0, Math.PI * 0.55)), mHair, -0.01 * s, 0.08 * s, 0);
    addMesh(head, G(new THREE.CylinderGeometry(0.045 * s, 0.055 * s, 0.12 * s, 6)), mHair, -0.02 * s, 0.23 * s, 0);
    addMesh(head, G(new THREE.BoxGeometry(0.2 * s, 0.022 * s, 0.022 * s)), mAccent, -0.02 * s, 0.24 * s, 0);
    // weathered beard
    addMesh(head, G(taperBox(0.16 * s, 0.16 * s, 0.12 * s, 1, 1, 0.55, 0.6)), mHair, 0.03 * s, -0.08 * s, 0);
  } else if (look.hairStyle === 'helmet') {
    addMesh(head, G(new THREE.SphereGeometry(0.158 * s, 7, 5, 0, Math.PI * 2, 0, Math.PI * 0.62)), mArmor, 0, 0.07 * s, 0);
    addMesh(head, G(new THREE.BoxGeometry(0.24 * s, 0.05 * s, 0.28 * s, 1, 1, 1)), mArmor, 0, 0.06 * s, 0);
    addMesh(head, G(new THREE.BoxGeometry(0.035 * s, 0.16 * s, 0.05 * s)), mMetal, 0.15 * s, 0.09 * s, 0);
    addMesh(head, G(taperBox(0.05 * s, 0.16 * s, 0.2 * s, 0.6, 0.8)), mArmor, 0, 0.19 * s, 0);
  } else if (look.hairStyle === 'hood') {
    addMesh(head, G(new THREE.SphereGeometry(0.17 * s, 7, 5, 0, Math.PI * 2, 0, Math.PI * 0.72)), mClothDark, -0.02 * s, 0.065 * s, 0);
    addMesh(head, G(taperBox(0.13 * s, 0.18 * s, 0.16 * s, 1, 1, 0.6, 0.7)), mClothDark, -0.1 * s, -0.02 * s, 0);
  } else {
    addMesh(head, G(new THREE.SphereGeometry(0.14 * s, 7, 5, 0, Math.PI * 2, 0, Math.PI * 0.5)), mHair, -0.01 * s, 0.08 * s, 0);
    // small knot
    addMesh(head, G(new THREE.SphereGeometry(0.05 * s, 5, 4)), mHair, -0.12 * s, 0.16 * s, 0);
  }

  // ---- Arms (shoulder pivot -> elbow pivot)
  function buildArm(side: 1 | -1): { arm: THREE.Group; fore: THREE.Group; hand: THREE.Group } {
    const arm = new THREE.Group();
    arm.position.set(side * 0.21 * w * s, torsoH * 0.88, 0);
    torso.add(arm);
    const upperLen = 0.28 * s;
    addMesh(arm, G(prism(0.062 * s, 0.052 * s, upperLen, 6)), mCloth, 0, -upperLen * 0.5, 0);
    if (look.shoulderPlates && side === 1) {
      addMesh(arm, G(taperBox(0.15 * s, 0.09 * s, 0.2 * s, 0.7, 0.8)), mArmor, 0, 0.01 * s, 0);
    }
    const fore = new THREE.Group();
    fore.position.y = -upperLen;
    arm.add(fore);
    const foreLen = 0.26 * s;
    addMesh(fore, G(prism(0.05 * s, 0.04 * s, foreLen, 6)), mClothDark, 0, -foreLen * 0.5, 0);
    // bracer
    addMesh(fore, G(new THREE.CylinderGeometry(0.052 * s, 0.048 * s, 0.12 * s, 6)), mLeather, 0, -foreLen * 0.62, 0);
    const hand = new THREE.Group();
    hand.position.y = -foreLen;
    fore.add(hand);
    addMesh(hand, G(new THREE.BoxGeometry(0.07 * s, 0.09 * s, 0.07 * s)), mSkin, 0, -0.02 * s, 0);
    return { arm, fore, hand };
  }
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // ---- Hand socket (right hand) for the 2D sword sprite
  const handSocket = new THREE.Group();
  handSocket.position.set(0, -0.03 * s, 0.02 * s);
  rightArm.hand.add(handSocket);

  // Lookout's staff is part of the rig (a simple spear prop), not the 2D sword.
  if (look.spear) {
    const staff = new THREE.Group();
    staff.position.set(0, 0, 0);
    handSocket.add(staff);
    addMesh(staff, G(new THREE.CylinderGeometry(0.014 * s, 0.016 * s, 1.9 * s, 5)), mLeather, 0, 0.55 * s, 0);
    addMesh(staff, G(new THREE.ConeGeometry(0.035 * s, 0.16 * s, 5)), mMetal, 0, 1.55 * s, 0);
    staff.rotation.x = 0.15;
  }

  // Sada's weathered bell-keeper staff is mounted on his back (not in the hand).
  if (variant === 'sada') {
    const backStaff = new THREE.Group();
    backStaff.position.set(-0.06 * s, torsoH * 0.55, -0.16 * w * s);
    backStaff.rotation.z = -0.42;
    torso.add(backStaff);
    addMesh(backStaff, G(new THREE.CylinderGeometry(0.02 * s, 0.024 * s, 1.55 * s, 5)), mLeather, 0, 0.25 * s, 0);
    addMesh(backStaff, G(new THREE.CylinderGeometry(0.035 * s, 0.055 * s, 0.12 * s, 6)), mAccent, 0, 1.04 * s, 0);
    addMesh(backStaff, G(new THREE.TorusGeometry(0.04 * s, 0.012 * s, 4, 8)), mMetal, 0, 0.98 * s, 0).rotation.x = Math.PI / 2;
  }

  // Ren's bell charm hangs from the belt (a little bronze bell — his clapper-less bell's sibling).
  if (look.bellCharm) {
    const charm = new THREE.Group();
    charm.position.set(-0.16 * w * s, -0.02 * s, 0.1 * s);
    pelvis.add(charm);
    addMesh(charm, G(new THREE.CylinderGeometry(0.012 * s, 0.012 * s, 0.09 * s, 4)), mLeather, 0, -0.05 * s, 0);
    addMesh(charm, G(new THREE.CylinderGeometry(0.028 * s, 0.05 * s, 0.08 * s, 6)), variant === 'sada' ? mAccent : M(0xc79a4a, { metal: 0.4, rough: 0.5 }), 0, -0.13 * s, 0);
  }

  // ---- Legs
  function buildLeg(side: 1 | -1): { leg: THREE.Group; shin: THREE.Group; foot: THREE.Group } {
    const leg = new THREE.Group();
    leg.position.set(side * 0.105 * w * s, -0.06 * s, 0);
    pelvis.add(leg);
    const thighLen = 0.42 * s;
    addMesh(leg, G(prism(0.078 * s, 0.06 * s, thighLen, 6)), mClothDark, 0, -thighLen * 0.5, 0);
    const shin = new THREE.Group();
    shin.position.y = -thighLen;
    leg.add(shin);
    const shinLen = 0.4 * s;
    addMesh(shin, G(prism(0.058 * s, 0.042 * s, shinLen, 6)), mClothDark, 0, -shinLen * 0.5, 0);
    // shin wrap / greave
    addMesh(shin, G(new THREE.CylinderGeometry(0.06 * s, 0.05 * s, 0.16 * s, 6)), variant === 'iron' || variant === 'sada' ? mArmor : mLeather, 0, -shinLen * 0.45, 0);
    const foot = new THREE.Group();
    foot.position.y = -shinLen;
    shin.add(foot);
    addMesh(foot, G(new THREE.BoxGeometry(0.1 * s, 0.07 * s, 0.22 * s)), variant === 'iron' || variant === 'sada' ? mArmor : mLeather, 0.03 * s, -0.02 * s, 0);
    return { leg, shin, foot };
  }
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Ground the feet exactly at y=0.
  const feetY = hipY - 0.06 * s - 0.42 * s - 0.4 * s - 0.055 * s;
  body.position.y = -feetY;

  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
    }
  });

  return {
    root,
    body,
    torso,
    head,
    armL: leftArm.arm,
    armR: rightArm.arm,
    foreL: leftArm.fore,
    foreR: rightArm.fore,
    legL: leftLeg.leg,
    legR: rightLeg.leg,
    shinL: leftLeg.shin,
    shinR: rightLeg.shin,
    scarf,
    sash,
    handSocket,
    height: h,
    variant,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
