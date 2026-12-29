/**
 * SceneManager: owns the renderer, the Three.js scene, lighting and the
 * resize/DPR policy. Keeps things light for integrated GPUs.
 */

import * as THREE from 'three';
import { BackdropSet, type SectionId } from './Backdrops';
import { Weather, type WeatherKind } from './Weather';
import { Effects } from './Effects';
import { buildProp, type BuiltProp } from './Props';
import type { LevelDef } from '../levels/types';

export class SceneManager {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly weather: Weather;
  readonly effects: Effects;
  readonly gameplay = new THREE.Group();
  readonly propGroup = new THREE.Group();
  private backdrop: BackdropSet;
  private hemi: THREE.HemisphereLight;
  private key: THREE.DirectionalLight;
  private ambient: THREE.AmbientLight;
  private props: BuiltProp[] = [];
  private dprCap = 1.5;
  private renderScale = 1;
  private canvasWidth = 1280;
  private canvasHeight = 720;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      stencil: false,
      depth: true,
      preserveDrawingBuffer: true,
    });
    this.renderer.setClearColor(0x0a0e16, 1);
    this.scene.background = new THREE.Color(0x0a0e16);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.5;
    this.renderer.shadowMap.enabled = false; // painted shadows only — integrated-GPU friendly
    this.scene.fog = null;

    this.ambient = new THREE.AmbientLight(0x9fb0c8, 0.75);
    this.hemi = new THREE.HemisphereLight(0xb9cbe6, 0x2a2620, 1.5);
    this.key = new THREE.DirectionalLight(0xffe2b8, 1.6);
    this.key.position.set(-4, 8, 6);
    this.scene.add(this.ambient, this.hemi, this.key);

    this.backdrop = new BackdropSet('title', 0);
    this.scene.add(this.backdrop.group);
    this.weather = new Weather();
    this.scene.add(this.weather.group);
    this.effects = new Effects();
    this.scene.add(this.effects.group);
    this.scene.add(this.propGroup);
    this.scene.add(this.gameplay);
  }

  setRenderScale(scale: number): void {
    this.renderScale = Math.max(0.6, Math.min(1.5, scale));
    this.applySize();
  }

  setSection(section: SectionId, startX: number): void {
    this.backdrop.setBackdrop(section, startX);
    // Section-specific lighting mood.
    switch (section) {
      case 'road':
        this.hemi.color.setHex(0x9fb6d6);
        this.hemi.groundColor.setHex(0x2b2a24);
        this.hemi.intensity = 1.35;
        this.key.color.setHex(0xffe0b0);
        this.key.intensity = 1.55;
        this.ambient.intensity = 0.72;
        break;
      case 'village':
        this.hemi.color.setHex(0xa8b6cc);
        this.hemi.groundColor.setHex(0x2b2822);
        this.key.color.setHex(0xffd9a0);
        this.hemi.intensity = 1.3;
        this.key.intensity = 1.5;
        this.ambient.intensity = 0.7;
        break;
      case 'bamboo':
        this.hemi.color.setHex(0x9fc4a6);
        this.hemi.groundColor.setHex(0x1d2a20);
        this.key.color.setHex(0xe8f0c0);
        this.hemi.intensity = 1.3;
        this.key.intensity = 1.65;
        this.ambient.intensity = 0.72;
        break;
      case 'shrine':
        this.hemi.color.setHex(0xb0b0c4);
        this.hemi.groundColor.setHex(0x262420);
        this.key.color.setHex(0xffcf92);
        this.hemi.intensity = 1.25;
        this.key.intensity = 1.5;
        this.ambient.intensity = 0.72;
        break;
      case 'tower':
      case 'title':
      default:
        this.hemi.color.setHex(0x9aa8c6);
        this.hemi.groundColor.setHex(0x1a1c22);
        this.key.color.setHex(0xffd39a);
        this.hemi.intensity = 1.2;
        this.key.intensity = 1.55;
        this.ambient.intensity = 0.68;
        break;
    }
  }

  setWeather(kind: WeatherKind | 'none', seed = 7): void {
    this.weather.setKind(kind, seed);
  }

  spawnProps(level: LevelDef): void {
    this.clearProps();
    for (const p of level.props) {
      const built = buildProp(p);
      this.props.push(built);
      this.propGroup.add(built.group);
    }
  }

  /** Spawn a single prop on the fly (opened gates etc.). */
  addProp(def: Parameters<typeof buildProp>[0]): BuiltProp {
    const built = buildProp(def);
    this.props.push(built);
    this.propGroup.add(built.group);
    return built;
  }

  clearProps(): void {
    for (const p of this.props) {
      this.propGroup.remove(p.group);
      p.dispose();
    }
    this.props = [];
  }

  updateBackdrop(cameraX: number): void {
    this.backdrop.update(cameraX);
    this.weather.setCenter(cameraX, 3, 14);
  }

  update(dt: number): void {
    this.weather.update(dt);
    this.effects.update(dt);
  }

  resize(width: number, height: number): void {
    this.canvasWidth = width;
    this.canvasHeight = height;
    this.applySize();
  }

  private applySize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, this.dprCap) * this.renderScale;
    this.renderer.setPixelRatio(Math.max(0.6, dpr));
    this.renderer.setSize(this.canvasWidth, this.canvasHeight, false);
  }

  render(camera: THREE.Camera): void {
    this.renderer.render(this.scene, camera);
  }

  dispose(): void {
    this.clearProps();
    this.backdrop.dispose();
    this.weather.dispose();
    this.effects.dispose();
    this.renderer.dispose();
  }
}
