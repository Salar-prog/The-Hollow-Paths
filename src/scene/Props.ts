/**
 * Authored low-poly 3D props placed in the gameplay lane. These read as
 * painted/flat-shaded miniatures rather than primitive boxes: lanterns,
 * bell posts, gates, carts, braziers, shrine bells and the great tower bell.
 */

import * as THREE from 'three';
import type { PropDef } from '../levels/types';

function std(color: number, opts: { rough?: number; metal?: number; emissive?: number; flat?: boolean } = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.rough ?? 0.85,
    metalness: opts.metal ?? 0.05,
    flatShading: opts.flat ?? true,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissive ? 0.75 : 0,
  });
}

const MAT = {
  darkWood: std(0x2a2018),
  wood: std(0x4a3625),
  stone: std(0x555a58),
  stoneDark: std(0x343a3a),
  bronze: std(0xb8863e, { metal: 0.55, rough: 0.42 }),
  bronzeDark: std(0x6b4c24, { metal: 0.4, rough: 0.55 }),
  vermilion: std(0xb8543f),
  paper: std(0xe5d6b4, { emissive: 0xd69a4a }),
  ember: std(0xf2a04a, { emissive: 0xf08a3a }),
  cloth: std(0x8e4236),
};

export interface BuiltProp {
  group: THREE.Group;
  glow?: THREE.PointLight;
  dispose: () => void;
}

export function buildProp(def: PropDef): BuiltProp {
  const group = new THREE.Group();
  group.position.set(def.x, def.y ?? 0, def.z ?? 0);
  const scale = def.scale ?? 1;
  group.scale.setScalar(scale);
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const G = <T extends THREE.BufferGeometry>(g: T): T => { geos.push(g); return g; };
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  let glow: THREE.PointLight | undefined;

  switch (def.kind) {
    case 'lantern': {
      add(G(new THREE.CylinderGeometry(0.14, 0.2, 0.3, 6)), MAT.stoneDark, 0, 0.15, 0);
      add(G(new THREE.CylinderGeometry(0.06, 0.08, 0.72, 6)), MAT.stone, 0, 0.64, 0);
      const lit = def.lit !== false;
      if (lit) {
        add(G(new THREE.CylinderGeometry(0.15, 0.15, 0.24, 6)), lit ? MAT.paper : MAT.stone, 0, 1.12, 0);
        add(G(new THREE.ConeGeometry(0.3, 0.18, 6)), MAT.stoneDark, 0, 1.33, 0);
        add(G(new THREE.SphereGeometry(0.045, 5, 4)), MAT.stoneDark, 0, 1.45, 0);
        glow = new THREE.PointLight(0xe6a552, 2.2, 5.5, 2);
        glow.position.set(0, 1.12, 0.2);
        group.add(glow);
      } else {
        add(G(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 6)), MAT.stoneDark, 0, 1.1, 0);
        add(G(new THREE.ConeGeometry(0.28, 0.16, 6)), MAT.stoneDark, 0, 1.3, 0);
      }
      break;
    }
    case 'brazier': {
      add(G(new THREE.CylinderGeometry(0.18, 0.28, 0.4, 6)), MAT.stoneDark, 0, 0.2, 0);
      add(G(new THREE.CylinderGeometry(0.3, 0.2, 0.22, 6)), MAT.bronzeDark, 0, 0.5, 0);
      if (def.lit !== false) {
        add(G(new THREE.ConeGeometry(0.22, 0.34, 5)), MAT.ember, 0, 0.72, 0);
        glow = new THREE.PointLight(0xf2a04a, 2.6, 6, 2);
        glow.position.set(0, 0.85, 0.2);
        group.add(glow);
      }
      break;
    }
    case 'bellpost': {
      add(G(new THREE.CylinderGeometry(0.045, 0.065, 2.3, 5)), MAT.darkWood, 0, 1.15, 0);
      add(G(new THREE.BoxGeometry(0.85, 0.09, 0.11)), MAT.darkWood, 0.2, 2.25, 0);
      add(G(new THREE.BoxGeometry(0.09, 0.09, 0.7)), MAT.darkWood, 0.55, 2.25, 0);
      add(G(new THREE.CylinderGeometry(0.11, 0.16, 0.24, 6)), MAT.bronze, 0.55, 2.02, 0);
      add(G(new THREE.SphereGeometry(0.05, 5, 4)), MAT.bronzeDark, 0.55, 1.87, 0);
      break;
    }
    case 'gate': {
      // Provincial path gate: tapered pillars + curved lintel + vermilion banner.
      add(G(new THREE.CylinderGeometry(0.085, 0.11, 2.7, 5)), MAT.darkWood, -0.55, 1.35, 0);
      add(G(new THREE.CylinderGeometry(0.085, 0.11, 2.7, 5)), MAT.darkWood, 0.55, 1.35, 0);
      const lintel = add(G(new THREE.BoxGeometry(1.7, 0.13, 0.16)), MAT.darkWood, 0, 2.58, 0);
      lintel.rotation.z = 0.03;
      add(G(new THREE.BoxGeometry(1.55, 0.08, 0.13)), MAT.vermilion, 0, 2.38, 0);
      add(G(new THREE.BoxGeometry(0.16, 0.34, 0.03)), MAT.cloth, -0.46, 2.14, 0.06);
      break;
    }
    case 'stone': {
      const rock = add(G(new THREE.DodecahedronGeometry(0.35, 0)), MAT.stoneDark, 0, 0.2, 0);
      rock.scale.set(1.3, 0.85, 0.8);
      rock.rotation.set(0.2, 0.4, 0.1);
      add(G(new THREE.BoxGeometry(0.16, 0.65, 0.14)), MAT.stone, 0.22, 0.42, 0);
      add(G(new THREE.CylinderGeometry(0.07, 0.11, 0.16, 6)), MAT.bronze, 0.22, 0.78, 0);
      break;
    }
    case 'cart': {
      add(G(new THREE.BoxGeometry(1.5, 0.55, 0.75)), MAT.wood, 0, 0.65, 0);
      for (const sx of [-0.55, 0.55]) {
        for (const sz of [-0.42, 0.42]) {
          const wheel = add(G(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 8)), MAT.darkWood, sx, 0.34, sz);
          wheel.rotation.x = Math.PI / 2;
        }
      }
      add(G(new THREE.BoxGeometry(0.14, 0.07, 1.2)), MAT.darkWood, -0.95, 0.45, 0);
      break;
    }
    case 'banner': {
      add(G(new THREE.CylinderGeometry(0.035, 0.045, 2.8, 5)), MAT.darkWood, 0, 1.4, 0);
      const cloth = add(G(new THREE.PlaneGeometry(0.42, 1.35)), MAT.cloth, 0.25, 1.85, 0);
      cloth.material = new THREE.MeshStandardMaterial({ color: 0xb8543f, side: THREE.DoubleSide, roughness: 0.9, flatShading: true });
      mats.push(cloth.material);
      break;
    }
    case 'fence': {
      for (let i = 0; i < 4; i++) {
        add(G(new THREE.CylinderGeometry(0.035, 0.045, 1.0, 5)), MAT.darkWood, i * 0.55, 0.5, 0);
      }
      add(G(new THREE.BoxGeometry(1.75, 0.06, 0.06)), MAT.darkWood, 0.82, 0.72, 0);
      add(G(new THREE.BoxGeometry(1.75, 0.06, 0.06)), MAT.darkWood, 0.82, 0.35, 0);
      break;
    }
    case 'crate': {
      add(G(new THREE.BoxGeometry(0.65, 0.65, 0.65)), MAT.wood, 0, 0.325, 0);
      add(G(new THREE.BoxGeometry(0.7, 0.07, 0.7)), MAT.darkWood, 0, 0.64, 0);
      break;
    }
    case 'well': {
      add(G(new THREE.CylinderGeometry(0.55, 0.6, 0.72, 8)), MAT.stone, 0, 0.36, 0);
      add(G(new THREE.CylinderGeometry(0.44, 0.44, 0.04, 8)), MAT.stoneDark, 0, 0.72, 0);
      add(G(new THREE.CylinderGeometry(0.05, 0.06, 1.25, 5)), MAT.darkWood, -0.5, 1.1, 0);
      add(G(new THREE.CylinderGeometry(0.05, 0.06, 1.25, 5)), MAT.darkWood, 0.5, 1.1, 0);
      add(G(new THREE.ConeGeometry(0.95, 0.45, 4)), MAT.stoneDark, 0, 1.95, 0).rotation.y = Math.PI / 4;
      break;
    }
    case 'statue': {
      add(G(new THREE.CylinderGeometry(0.42, 0.5, 0.25, 6)), MAT.stoneDark, 0, 0.125, 0);
      add(G(new THREE.CylinderGeometry(0.2, 0.32, 1.2, 6)), MAT.stone, 0, 0.85, 0);
      add(G(new THREE.IcosahedronGeometry(0.22, 0)), MAT.stone, 0, 1.6, 0);
      add(G(new THREE.ConeGeometry(0.28, 0.22, 6)), MAT.stoneDark, 0, 1.84, 0);
      break;
    }
    case 'shrine': {
      add(G(new THREE.BoxGeometry(2.6, 0.3, 1.5)), MAT.stoneDark, 0, 0.15, 0);
      add(G(new THREE.BoxGeometry(2.0, 1.15, 1.1)), MAT.wood, 0, 0.86, 0);
      const roof = add(G(new THREE.ConeGeometry(1.95, 0.75, 4)), MAT.stoneDark, 0, 1.82, 0);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1.0, 1, 0.75);
      add(G(new THREE.BoxGeometry(0.45, 0.75, 0.05)), MAT.vermilion, 0, 0.75, 0.58);
      break;
    }
    case 'shrinebell': {
      // Small resonant bell on a wooden frame — interactable.
      add(G(new THREE.CylinderGeometry(0.05, 0.06, 1.7, 5)), MAT.darkWood, -0.35, 0.85, 0);
      add(G(new THREE.CylinderGeometry(0.05, 0.06, 1.7, 5)), MAT.darkWood, 0.35, 0.85, 0);
      add(G(new THREE.BoxGeometry(0.95, 0.09, 0.1)), MAT.darkWood, 0, 1.68, 0);
      add(G(new THREE.CylinderGeometry(0.16, 0.24, 0.38, 7)), MAT.bronze, 0, 1.34, 0);
      add(G(new THREE.SphereGeometry(0.055, 5, 4)), MAT.bronzeDark, 0, 1.12, 0);
      glow = new THREE.PointLight(0xe6b25a, 0.6, 2.2, 2);
      glow.position.set(0, 1.4, 0.2);
      group.add(glow);
      break;
    }
    case 'towerbell': {
      // The great bell of Amahara — the story's central object.
      add(G(new THREE.BoxGeometry(3.4, 0.35, 2.2)), MAT.stoneDark, 0, 0.175, 0);
      add(G(new THREE.CylinderGeometry(0.16, 0.2, 4.2, 6)), MAT.darkWood, -1.35, 2.1, 0);
      add(G(new THREE.CylinderGeometry(0.16, 0.2, 4.2, 6)), MAT.darkWood, 1.35, 2.1, 0);
      add(G(new THREE.BoxGeometry(3.1, 0.28, 0.35)), MAT.darkWood, 0, 4.05, 0);
      const bell = add(G(new THREE.CylinderGeometry(0.48, 0.85, 1.7, 10, 1, false)), MAT.bronze, 0, 2.95, 0);
      bell.rotation.y = 0.2;
      add(G(new THREE.SphereGeometry(0.16, 7, 5)), MAT.bronzeDark, 0, 2.05, 0);
      add(G(new THREE.TorusGeometry(0.22, 0.05, 5, 8)), MAT.bronze, 0, 3.9, 0);
      glow = new THREE.PointLight(0xe6b25a, 1.4, 7, 2);
      glow.position.set(0, 2.7, 0.6);
      group.add(glow);
      break;
    }
    default:
      break;
  }

  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) mesh.frustumCulled = false;
  });

  return {
    group,
    glow,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
