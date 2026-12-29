/**
 * Development collision visualisation: draws each solid as a wireframe box
 * plus the depth-lane boundaries and enemy line-of-sight blockers.
 */

import * as THREE from 'three';
import type { Solid, WorldBounds } from '../world/Motion';
import type { Rect2 } from '../ai/Perception';

export class CollisionDebug {
  readonly group = new THREE.Group();
  private material = new THREE.LineBasicMaterial({ color: 0x6cf0c8, transparent: true, opacity: 0.85, depthTest: false });
  private blockerMaterial = new THREE.LineBasicMaterial({ color: 0xff8a5c, transparent: true, opacity: 0.5, depthTest: false });
  private geos: THREE.BufferGeometry[] = [];
  private visible = false;

  setVisible(v: boolean): void {
    this.visible = v;
    this.group.visible = v;
  }

  rebuild(solids: readonly Solid[], bounds: WorldBounds, blockers: readonly Rect2[]): void {
    this.clear();
    for (const s of solids) {
      const geo = new THREE.BoxGeometry(s.maxX - s.minX, s.maxY - s.minY, s.maxZ - s.minZ);
      const edges = new THREE.EdgesGeometry(geo);
      geo.dispose();
      const line = new THREE.LineSegments(edges, this.material);
      line.position.set((s.minX + s.maxX) / 2, (s.minY + s.maxY) / 2, (s.minZ + s.maxZ) / 2);
      line.renderOrder = 50;
      line.frustumCulled = false;
      this.group.add(line);
      this.geos.push(edges);
    }
    // Depth lane edges (the two lines flanking the play corridor).
    for (const z of [bounds.minZ, bounds.maxZ]) {
      const pts = [
        new THREE.Vector3(bounds.minX, bounds.groundY + 0.02, z),
        new THREE.Vector3(bounds.maxX, bounds.groundY + 0.02, z),
      ];
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.Line(geo, this.material);
      line.renderOrder = 50;
      this.group.add(line);
      this.geos.push(geo);
    }
    // Blockers drawn as flat ground rectangles.
    for (const r of blockers) {
      const pts = [
        new THREE.Vector3(r.minX, 0.04, r.minZ),
        new THREE.Vector3(r.maxX, 0.04, r.minZ),
        new THREE.Vector3(r.maxX, 0.04, r.maxZ),
        new THREE.Vector3(r.minX, 0.04, r.maxZ),
        new THREE.Vector3(r.minX, 0.04, r.minZ),
      ];
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.Line(geo, this.blockerMaterial);
      line.renderOrder = 50;
      this.group.add(line);
      this.geos.push(geo);
    }
    // World ground line at the min/max X boundaries.
    for (const x of [bounds.minX, bounds.maxX]) {
      const pts = [
        new THREE.Vector3(x, bounds.groundY, bounds.minZ),
        new THREE.Vector3(x, bounds.groundY + 2.4, bounds.minZ),
        new THREE.Vector3(x, bounds.groundY + 2.4, bounds.maxZ),
        new THREE.Vector3(x, bounds.groundY, bounds.maxZ),
      ];
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.Line(geo, this.material);
      this.group.add(line);
      this.geos.push(geo);
    }
    this.group.visible = this.visible;
  }

  clear(): void {
    for (const g of this.geos) g.dispose();
    this.geos = [];
    for (let i = this.group.children.length - 1; i >= 0; i--) this.group.remove(this.group.children[i]!);
  }

  dispose(): void {
    this.clear();
    this.material.dispose();
    this.blockerMaterial.dispose();
  }
}
