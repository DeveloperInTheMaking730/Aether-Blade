import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {
  CombatModeType,
  DamageNumberHud,
  HudSnapshot,
  POWER_TIERS,
  PowerTierLevel,
  ProjectedTargetHud,
  SHADER_MODES,
  ShaderModeId,
  THEME_POWERS,
} from '../types/prototype';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  ANIME_CEL_SHADER,
  ANIMATED_PAINTERLY_SHADER,
  PENCIL_SKETCH_SHADER,
} from './postShaders';
import {
  buildDummyTargets,
  buildPlayerRig,
  buildWorldEnvironment,
  DummyEntity,
  PlayerRig,
  WorldEnvironmentRig,
} from './buildActors';
import { buildBoat, buildInvisibleIsland, BoatEntity, InvisibleIslandEntity } from './buildAddons';

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _proj = new THREE.Vector3();

interface ActiveProjectile {
  group: THREE.Group;
  dir: THREE.Vector3;
  speed: number;
  damage: number;
  life: number;
  maxLife: number;
  radius: number;
  color: string;
  hitIds: Set<string>;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface FloatingDamage {
  id: number;
  text: string;
  worldPos: THREE.Vector3;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  isCrit: boolean;
}

function detectSoftwareWebGL(): boolean {
  const probeCanvas = document.createElement('canvas');
  const gl = probeCanvas.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export class PrototypeEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private isSoftwareGl: boolean;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private animePass: ShaderPass | null = null;
  private animatedPass: ShaderPass | null = null;
  private sketchPass: ShaderPass | null = null;

  private textures: ProceduralTextureSet;
  private worldRig: WorldEnvironmentRig;
  private playerRig: PlayerRig;
  private dummies: DummyEntity[];
  private boat: BoatEntity;
  private invIsland: InvisibleIslandEntity;

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private envTex: THREE.Texture;

  private projectiles: ActiveProjectile[] = [];
  private particles: BurstParticle[] = [];
  private floatingDamages: FloatingDamage[] = [];
  private nextDamageId = 1;

  // Player & Progression State
  private playerPos = new THREE.Vector3(0, 0, 8.5);
  private playerVel = new THREE.Vector3(0, 0, 0);
  private playerYaw = 0;
  private camYaw = 0;
  private camPitch = 0.32;
  private camDist = 7.4;
  private grounded = true;
  private swingTimer = 0;

  private health = 100;
  private maxHealth = 100;
  private stamina = 100;
  private maxStamina = 100;
  private masteryXp = 0;
  private currency = 0;
  private gems = 0;
  private researchXp = 0;
  private powerTier: PowerTierLevel = 1;
  private shaderMode: ShaderModeId = 1;

  private combatMode: CombatModeType = 'melee';
  private activePowerIndex = 0;
  private isFlightActive = false;
  private isAutoDodgeActive = false;
  private isTransformed = false;
  private menuOpen = false;

  // Barebones v1 Oarfish & Dealer State
  private oarfishActive = false;
  private oarfishHp = 800;
  private oarfishMaxHp = 800;
  private oarfishKills = 0;
  private playerDeathsToOarfish = 0;
  private dealerPresent = false;

  private dashTimer = 0;
  private dashCooldownTimer = 0;
  private teleportCooldownTimer = 0;
  private snipeCooldownTimer = 0;
  private areaCooldownTimer = 0;
  private ultimateCooldownTimer = 0;
  private attackCooldownTimer = 0;
  private staminaRegenPause = 0;
  private dashDir = new THREE.Vector3(0, 0, -1);

  private statsCollapsed = false;
  private hotbarCollapsed = false;
  private currencyCollapsed = false;
  private questCollapsed = false;

  private lastLog = '[Barebones v1] Streamable Islands, Enemy Mobs, Giant Oarfish Ambush & The Dealer active!';

  private keys = new Set<string>();
  private isDragging = false;
  private dragMoved = false;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerLocked = false;
  private pausedForOverlay = false;

  private slashGeo: THREE.TorusGeometry;
  private particleGeo: THREE.BoxGeometry;

  private frameId = 0;
  private lastTime = performance.now();
  private hudEmitAccum = 0;
  private disposed = false;

  constructor(container: HTMLElement, onHudUpdate: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9ec0df);
    this.scene.fog = new THREE.FogExp2(0xb7cee3, 0.014);

    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.15, 220);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTex;
    pmrem.dispose();

    this.hemiLight = new THREE.HemisphereLight(0xbde0ff, 0x4b5c6e, 0.9);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff2dc, 2.35);
    this.keyLight.position.set(16, 26, 14);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x90c8ff, 0.72);
    this.rimLight.position.set(-14, 10, -18);
    this.scene.add(this.rimLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    this.worldRig = buildWorldEnvironment(this.textures);
    this.scene.add(this.worldRig.group);

    this.playerRig = buildPlayerRig(this.textures);
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.setPowerColor(POWER_TIERS[this.powerTier].colorHex, this.powerTier);
    this.scene.add(this.playerRig.root);

    this.dummies = buildDummyTargets(this.textures);
    for (const d of this.dummies) this.scene.add(d.group);

    this.boat = buildBoat(this.textures);
    this.scene.add(this.boat.group);

    this.invIsland = buildInvisibleIsland(this.textures);
    this.scene.add(this.invIsland.group);

    this.slashGeo = new THREE.TorusGeometry(0.95, 0.12, 8, 22, Math.PI * 0.78);
    this.slashGeo.rotateX(Math.PI / 2);
    this.slashGeo.rotateY(Math.PI * 0.11);
    this.particleGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);

    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));

      this.animePass = new ShaderPass(ANIME_CEL_SHADER);
      this.animePass.enabled = false;
      this.animePass.uniforms.uResolution.value.set(width, height);
      this.composer.addPass(this.animePass);

      this.animatedPass = new ShaderPass(ANIMATED_PAINTERLY_SHADER);
      this.animatedPass.enabled = false;
      this.animatedPass.uniforms.uResolution.value.set(width, height);
      this.composer.addPass(this.animatedPass);

      this.sketchPass = new ShaderPass(PENCIL_SKETCH_SHADER);
      this.sketchPass.enabled = false;
      this.sketchPass.uniforms.uResolution.value.set(width, height);
      this.composer.addPass(this.sketchPass);
    }

    this.setShaderMode(1);
    this.updateCamera(1);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud();
    this.lastTime = performance.now();
    this.tick();
  }

  public setOverlayPaused(paused: boolean): void {
    this.pausedForOverlay = paused;
    if (paused) {
      this.keys.clear();
      this.isDragging = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    }
  }

  public setShaderMode(mode: ShaderModeId): void {
    this.shaderMode = mode;
    this.worldRig.applyShaderMode(mode);
    this.playerRig.applyShaderMode(mode);
    for (const d of this.dummies) d.applyShaderMode(mode);
    this.boat.applyShaderMode(mode);
    this.invIsland.applyShaderMode(mode);

    if (this.animePass) this.animePass.enabled = mode === 2;
    if (this.animatedPass) this.animatedPass.enabled = mode === 3;
    if (this.sketchPass) this.sketchPass.enabled = mode === 4;

    const spec = SHADER_MODES.find((m) => m.id === mode);
    this.lastLog = `[ShaderSwitcher] Mode [${mode}]: ${spec?.name ?? 'Unknown'}`;
    this.emitHud();
  }

  public upgradePowerTier(): void {
    const next = (this.powerTier >= 4 ? 1 : this.powerTier + 1) as PowerTierLevel;
    this.powerTier = next;
    const cfg = POWER_TIERS[next];
    this.playerRig.setPowerColor(cfg.colorHex, next);
    this.lastLog = `[PowerSystem] Tier ${next} (${cfg.label}) | Dmg ${cfg.damage}`;
    this.spawnBurst(this.playerPos.clone().add(_v1.set(0, 1.2, 0)), cfg.colorHex, 12);
    this.emitHud();
  }

  public cycleMagicPower(): void {
    this.activePowerIndex = (this.activePowerIndex + 1) % THEME_POWERS.length;
    const p = THEME_POWERS[this.activePowerIndex];
    this.combatMode = 'magic';
    this.lastLog = `[Theme Power] Equipped: ${p.name} [${p.theme}] (Dmg: ${p.baseDmg})`;
    this.emitHud();
  }

  public toggleMenu(): void {
    this.menuOpen = !this.menuOpen;
    this.setOverlayPaused(this.menuOpen);
    this.lastLog = this.menuOpen ? '[Menu] Theme & Loadout Menu opened.' : '[Menu] Menu closed.';
    this.emitHud();
  }

  public selectStarterLoadout(type: 'rookie' | 'sword' | 'caster'): void {
    if (type === 'rookie') {
      this.combatMode = 'melee';
      this.lastLog = '[Loadout] Equipped Starter: Rookie Brawler';
    } else if (type === 'sword') {
      this.combatMode = 'sword';
      this.lastLog = '[Loadout] Equipped Starter: Tide Swordsman';
    } else {
      this.combatMode = 'magic';
      this.activePowerIndex = 0;
      this.lastLog = '[Loadout] Equipped Starter: Sea Caster';
    }
    this.emitHud();
  }

  public triggerOarfishAmbush(): void {
    this.oarfishActive = true;
    this.oarfishMaxHp = 800 * (1.0 + this.playerDeathsToOarfish * 0.2);
    this.oarfishHp = this.oarfishMaxHp;
    this.dealerPresent = true;
    this.lastLog = '[Ambush!] ZERO-WARNING GIANT OARFISH AMBUSH SPAWNED IN DEEP WATER!';
    this.emitHud();
  }

  public toggleStatsPanel(): void { this.statsCollapsed = !this.statsCollapsed; this.emitHud(); }
  public toggleHotbarPanel(): void { this.hotbarCollapsed = !this.hotbarCollapsed; this.emitHud(); }
  public toggleCurrencyPanel(): void { this.currencyCollapsed = !this.currencyCollapsed; this.emitHud(); }
  public toggleQuestPanel(): void { this.questCollapsed = !this.questCollapsed; this.emitHud(); }
  public toggleAllHud(): void {
    const all = !(this.statsCollapsed && this.hotbarCollapsed && this.currencyCollapsed);
    this.statsCollapsed = all;
    this.hotbarCollapsed = all;
    this.currencyCollapsed = all;
    this.emitHud();
  }

  public resetPrototype(): void {
    this.playerPos.set(0, 0, 8.5);
    this.playerVel.set(0, 0, 0);
    this.health = 100;
    this.stamina = 100;
    this.masteryXp = 0;
    this.currency = 0;
    this.gems = 0;
    this.researchXp = 0;
    this.powerTier = 1;
    this.combatMode = 'melee';
    this.oarfishActive = false;
    this.dealerPresent = false;
    this.menuOpen = false;
    this.playerRig.setPowerColor(POWER_TIERS[1].colorHex, 1);

    for (const d of this.dummies) {
      d.hp = d.maxHp;
      d.respawning = false;
      d.respawnTimer = 0;
      d.flashTimer = 0;
      d.wobbleTimer = 0;
      d.group.visible = true;
      d.group.scale.setScalar(1);
      d.setFlash(false);
    }
    this.lastLog = '[Barebones v1] Prototype reset.';
    this.emitHud();
  }

  public togglePointerLock(): void {
    const canvas = this.renderer.domElement;
    if (document.pointerLockElement === canvas) {
      document.exitPointerLock?.();
    } else {
      canvas.requestPointerLock?.();
    }
  }

  public triggerAttack(): boolean {
    if (this.attackCooldownTimer > 0 || this.pausedForOverlay || this.menuOpen) return false;

    let dmg = 18;
    let cd = 0.20;
    let cost = 8;
    let color = '#67e8f9';
    let label = 'Melee Strike';

    const mult = (this.isTransformed ? 1.5 : 1.0) * (this.powerTier * 0.35 + 0.65);

    if (this.combatMode === 'melee') {
      dmg = Math.round(18 * mult);
      cd = 0.18;
      cost = 6;
      color = '#fbbf24';
      label = 'Melee Martial Combo';
    } else if (this.combatMode === 'magic') {
      const p = THEME_POWERS[this.activePowerIndex];
      dmg = Math.round(p.baseDmg * mult);
      cd = p.cooldown;
      cost = p.staminaCost;
      color = p.colorHex;
      label = `Magic (${p.name})`;
    } else if (this.combatMode === 'sword') {
      dmg = Math.round(26 * mult);
      cd = 0.24;
      cost = 10;
      color = '#38bdf8';
      label = 'Sword Slash Combo';
    } else {
      dmg = Math.round(15 * mult);
      cd = 0.15;
      cost = 5;
      color = '#f43f5e';
      label = 'Gun Rapid Shot';
    }

    if (this.stamina < cost) {
      this.lastLog = `[Combat] Low energy (need ${cost})`;
      this.emitHud();
      return false;
    }

    this.stamina = Math.max(0, this.stamina - cost);
    this.staminaRegenPause = 0.4;
    this.attackCooldownTimer = cd;
    this.swingTimer = 0.18;

    const aimX = -Math.sin(this.camYaw);
    const aimZ = -Math.cos(this.camYaw);
    this.playerYaw = Math.atan2(-aimX, -aimZ);

    const group = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color: this.shaderMode === 4 ? 0x18181c : color,
      transparent: true,
      opacity: 0.94,
    });
    const arc = new THREE.Mesh(this.slashGeo, mat);
    group.add(arc);

    group.position.set(
      this.playerPos.x + aimX * 1.15,
      this.playerPos.y + 1.12,
      this.playerPos.z + aimZ * 1.15
    );
    group.rotation.y = this.playerYaw;
    group.scale.setScalar(POWER_TIERS[this.powerTier].scale);
    this.scene.add(group);

    this.projectiles.push({
      group,
      dir: new THREE.Vector3(aimX, 0, aimZ).normalize(),
      speed: 30,
      damage: dmg,
      life: 0,
      maxLife: 1.2,
      radius: 0.85,
      color,
      hitIds: new Set(),
    });

    this.lastLog = `[Combat] ${label} -> Dmg ${dmg}`;
    this.emitHud();
    return true;
  }

  private getMoveVector(): THREE.Vector3 {
    let f = 0;
    let r = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) f += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) f -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) r += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) r -= 1;

    _v1.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    _v2.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));

    const out = new THREE.Vector3();
    out.addScaledVector(_v1, f);
    out.addScaledVector(_v2, r);
    if (out.lengthSq() > 0.0001) out.normalize();
    return out;
  }

  private spawnBurst(origin: THREE.Vector3, colorHex: string, count: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color: this.shaderMode === 4 ? 0x222226 : colorHex,
    });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.copy(origin);
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 3.2 + Math.random() * 6.2;
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(Math.cos(angle) * spd, 3.2 + Math.random() * 4.8, Math.sin(angle) * spd),
        life: 0,
        maxLife: 0.35 + Math.random() * 0.2,
      });
    }
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.pausedForOverlay && e.code !== 'KeyM') return;
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.code === 'Space') e.preventDefault();
    this.keys.add(e.code);

    if (e.repeat) return;

    if (e.code === 'Digit1') {
      if (e.shiftKey) this.setShaderMode(1);
      else { this.combatMode = 'melee'; this.lastLog = '[Combat] Mode 1: Melee'; }
    } else if (e.code === 'Digit2') {
      if (e.shiftKey) this.setShaderMode(2);
      else { this.combatMode = 'magic'; this.lastLog = '[Combat] Mode 2: Magic'; }
    } else if (e.code === 'Digit3') {
      if (e.shiftKey) this.setShaderMode(3);
      else { this.combatMode = 'sword'; this.lastLog = '[Combat] Mode 3: Sword'; }
    } else if (e.code === 'Digit4') {
      if (e.shiftKey) this.setShaderMode(4);
      else { this.combatMode = 'gun'; this.lastLog = '[Combat] Mode 4: Gun'; }
    } else if (e.code === 'Tab') {
      e.preventDefault();
      this.cycleMagicPower();
    } else if (e.code === 'KeyM') {
      this.toggleMenu();
    } else if (e.code === 'KeyF') {
      this.isFlightActive = !this.isFlightActive;
      this.lastLog = `[Mobility] Flight: ${this.isFlightActive ? 'ACTIVE' : 'OFF'}`;
    } else if (e.code === 'KeyT') {
      this.playerPos.addScaledVector(new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw)), 6.0);
      this.spawnBurst(this.playerPos, '#38bdf8', 14);
      this.lastLog = '[Mobility] Teleport Blink!';
    } else if (e.code === 'KeyE') {
      if (this.dealerPresent && this.playerPos.distanceTo(new THREE.Vector3(12, 0, 12)) < 5) {
        this.gems += 5;
        this.researchXp += 200;
        this.lastLog = '[The Dealer] Traded dark lore for +5 Gems and +200 Research XP!';
      } else {
        this.isAutoDodgeActive = !this.isAutoDodgeActive;
        this.lastLog = `[Mobility] Auto-Dodge: ${this.isAutoDodgeActive ? 'ENABLED' : 'DISABLED'}`;
      }
    } else if (e.code === 'KeyO') {
      this.triggerOarfishAmbush();
    } else if (e.code === 'KeyH') {
      this.toggleAllHud();
    } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      this.togglePointerLock();
    }
    this.emitHud();
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.pausedForOverlay || e.button !== 0 || this.menuOpen) return;
    if (document.pointerLockElement === this.renderer.domElement) {
      this.triggerAttack();
      return;
    }
    this.isDragging = true;
    this.dragMoved = false;
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.pausedForOverlay || this.menuOpen) return;
    if (document.pointerLockElement === this.renderer.domElement) {
      this.camYaw -= e.movementX * 0.0032;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + e.movementY * 0.0028, 0.06, 1.05);
      return;
    }
    if (!this.isDragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY) > 6) {
      this.dragMoved = true;
    }
    this.camYaw -= dx * 0.0055;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0045, 0.06, 1.05);
  };

  private onPointerUp = (e: PointerEvent) => {
    if (this.isDragging && !this.dragMoved && e.button === 0) {
      this.triggerAttack();
    }
    this.isDragging = false;
  };

  private onWheel = (e: WheelEvent) => {
    if (this.pausedForOverlay || this.menuOpen) return;
    this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.006, 4.2, 13.5);
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private onResize = () => {
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
      this.animePass?.uniforms.uResolution.value.set(w, h);
      this.animatedPass?.uniforms.uResolution.value.set(w, h);
      this.sketchPass?.uniforms.uResolution.value.set(w, h);
    }
  };

  private onContextLost = (e: Event) => { e.preventDefault(); };

  private bindEvents(): void {
    const canvas = this.renderer.domElement;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('wheel', this.onWheel, { passive: true });
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    canvas.addEventListener('webglcontextlost', this.onContextLost);
  }

  private unbindEvents(): void {
    const canvas = this.renderer.domElement;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointermove', this.onPointerMove);
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    canvas.removeEventListener('wheel', this.onWheel);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    canvas.removeEventListener('webglcontextlost', this.onContextLost);
  }

  private stepSimulation(dt: number): void {
    if (this.attackCooldownTimer > 0) this.attackCooldownTimer = Math.max(0, this.attackCooldownTimer - dt);
    if (this.staminaRegenPause > 0) this.staminaRegenPause = Math.max(0, this.staminaRegenPause - dt);

    const mult = this.isTransformed ? 1.5 : 1.0;
    const moveDir = this.getMoveVector();

    if (this.isFlightActive) {
      this.playerVel.set(0, 0, 0);
      if (this.keys.has('Space')) this.playerVel.y = 12.0 * mult;
      else if (this.keys.has('KeyC') || this.keys.has('ControlLeft')) this.playerVel.y = -12.0 * mult;
      const spd = 20.0 * mult;
      this.playerVel.x = moveDir.x * spd;
      this.playerVel.z = moveDir.z * spd;
      this.playerPos.addScaledVector(this.playerVel, dt);
      this.stamina = Math.max(0, this.stamina - 4.0 * dt);
    } else {
      if (this.staminaRegenPause <= 0 && this.stamina < this.maxStamina) {
        this.stamina = Math.min(this.maxStamina, this.stamina + 32.0 * dt);
      }
      const speed = 12.0 * mult;
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, moveDir.x * speed, 24, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, moveDir.z * speed, 24, dt);
      this.playerVel.y -= 28.0 * dt;
      this.playerPos.addScaledVector(this.playerVel, dt);
    }

    const limit = this.worldRig.islandHalfSize - 0.85;
    if (this.playerPos.x > limit) this.playerPos.x = limit;
    if (this.playerPos.x < -limit) this.playerPos.x = -limit;
    if (this.playerPos.z > limit) this.playerPos.z = limit;
    if (this.playerPos.z < -limit) this.playerPos.z = -limit;

    let floorY = 0;
    for (const d of this.dummies) {
      if (!d.respawning) {
        const dx = this.playerPos.x - d.basePos.x;
        const dz = this.playerPos.z - d.basePos.z;
        if (Math.abs(dx) < 1.15 && Math.abs(dz) < 1.15 && this.playerPos.y >= 1.5) {
          floorY = Math.max(floorY, 1.8);
        }
      }
    }

    if (!this.isFlightActive) {
      if (this.playerPos.y <= floorY) {
        this.playerPos.y = floorY;
        this.playerVel.y = 0;
        this.grounded = true;
      } else if (this.playerVel.y < 0) {
        this.grounded = false;
      }
    }

    if (moveDir.lengthSq() > 0.01) {
      const targetYaw = Math.atan2(-moveDir.x, -moveDir.z);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, dt * 22);
    }

    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.visual.rotation.y = this.playerYaw;

    // Giant Oarfish boss behavior if active
    if (this.oarfishActive) {
      this.researchXp += Math.round(dt * 15);
      if (this.oarfishHp <= 0) {
        this.oarfishActive = false;
        this.oarfishKills++;
        this.gems += 15;
        this.researchXp += 500;
        this.lastLog = '[Giant Oarfish Defeated!] Dropped 15 Gems, 500 Research XP, and Leviathan Carcass!';
      }
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life += dt;
      p.group.position.addScaledVector(p.dir, p.speed * dt);
      let expired = p.life >= p.maxLife;

      if (this.oarfishActive) {
        const dx = p.group.position.x - (this.playerPos.x + 10);
        const dz = p.group.position.z - (this.playerPos.z + 10);
        if (dx * dx + dz * dz < 4.0) {
          this.oarfishHp = Math.max(0, this.oarfishHp - p.damage);
          this.spawnBurst(p.group.position, '#38bdf8', 12);
          this.lastLog = `[Giant Oarfish] Boss took ${p.damage} dmg (HP ${this.oarfishHp}/${this.oarfishMaxHp})`;
          expired = true;
        }
      }

      for (const d of this.dummies) {
        if (d.respawning || p.hitIds.has(d.id)) continue;
        const dx = p.group.position.x - d.basePos.x;
        const dz = p.group.position.z - d.basePos.z;
        if (dx * dx + dz * dz <= 1.25 * 1.25) {
          p.hitIds.add(d.id);
          this.damageDummy(d, p.damage, p.color, true);
          expired = true;
          break;
        }
      }
      if (expired) {
        this.scene.remove(p.group);
        this.projectiles.splice(i, 1);
      }
    }

    for (const d of this.dummies) {
      if (d.respawning) {
        d.respawnTimer -= dt;
        if (d.respawnTimer <= 0) {
          d.respawning = false;
          d.hp = d.maxHp;
          d.group.visible = true;
          d.setFlash(false);
        }
        continue;
      }
      if (d.flashTimer > 0) {
        d.flashTimer -= dt;
        if (d.flashTimer <= 0) d.setFlash(false);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      pt.mesh.position.addScaledVector(pt.vel, dt);
      if (pt.life >= pt.maxLife) {
        this.scene.remove(pt.mesh);
        this.particles.splice(i, 1);
      }
    }

    this.updateCamera(dt);
  }

  private damageDummy(d: DummyEntity, dmg: number, color: string, isCrit: boolean): void {
    d.hp = Math.max(0, d.hp - dmg);
    d.flashTimer = 0.1;
    d.setFlash(true);
    const killed = d.hp <= 0;
    this.masteryXp += killed ? 25 : 5;
    this.currency += killed ? 10 : 2;
    this.researchXp += killed ? 50 : 10;

    this.spawnBurst(d.basePos.clone().add(_v1.set(0, 1.1, 0)), color, 10);
    this.floatingDamages.push({
      id: this.nextDamageId++,
      text: `${dmg}`,
      worldPos: d.basePos.clone().add(new THREE.Vector3(0, 2.1, 0)),
      vy: 2.2,
      life: 0,
      maxLife: 0.8,
      color,
      isCrit,
    });

    if (killed) {
      d.respawning = true;
      d.respawnTimer = 3.0;
      d.group.visible = false;
    }
  }

  private updateCamera(dt: number): void {
    const tx = this.playerPos.x;
    const ty = this.playerPos.y + 2.12;
    const tz = this.playerPos.z;
    const horizDist = Math.cos(this.camPitch) * this.camDist;
    const cx = tx + Math.sin(this.camYaw) * horizDist;
    const cy = ty + Math.sin(this.camPitch) * this.camDist;
    const cz = tz + Math.cos(this.camYaw) * horizDist;

    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(tx, ty, tz);
  }

  private emitHud(): void {
    const targets: ProjectedTargetHud[] = this.dummies.map((d) => {
      _v1.set(d.basePos.x, 2.15, d.basePos.z);
      _proj.copy(_v1).project(this.camera);
      const w = this.container.clientWidth;
      const h = this.container.clientHeight;
      return {
        id: d.id,
        screenX: (_proj.x * 0.5 + 0.5) * w,
        screenY: (-_proj.y * 0.5 + 0.5) * h,
        hp: d.hp,
        maxHp: d.maxHp,
        visible: _proj.z >= -1 && _proj.z <= 1,
        respawning: d.respawning,
        respawnProgress: d.respawning ? 1 - d.respawnTimer / 3.0 : 0,
      };
    });

    const damageNumbers: DamageNumberHud[] = this.floatingDamages.map((fd) => {
      _proj.copy(fd.worldPos).project(this.camera);
      const w = this.container.clientWidth;
      const h = this.container.clientHeight;
      return {
        id: fd.id,
        text: fd.text,
        screenX: (_proj.x * 0.5 + 0.5) * w,
        screenY: (-_proj.y * 0.5 + 0.5) * h,
        opacity: Math.max(0, 1 - fd.life / fd.maxLife),
        color: fd.color,
        isCrit: fd.isCrit,
      };
    });

    this.onHudUpdate({
      health: this.health,
      maxHealth: this.maxHealth,
      stamina: this.stamina,
      maxStamina: this.maxStamina,
      masteryXp: this.masteryXp,
      currency: this.currency,
      gems: this.gems,
      researchXp: this.researchXp,
      powerTier: this.powerTier,
      combatMode: this.combatMode,
      activePowerIndex: this.activePowerIndex,
      isFlightActive: this.isFlightActive,
      isAutoDodgeActive: this.isAutoDodgeActive,
      isTransformed: this.isTransformed,
      oarfishActive: this.oarfishActive,
      oarfishHp: this.oarfishHp,
      oarfishMaxHp: this.oarfishMaxHp,
      oarfishKills: this.oarfishKills,
      playerDeathsToOarfish: this.playerDeathsToOarfish,
      dealerPresent: this.dealerPresent,
      dashCooldownRemaining: this.dashCooldownTimer,
      teleportCooldownRemaining: this.teleportCooldownTimer,
      snipeCooldownRemaining: this.snipeCooldownTimer,
      areaCooldownRemaining: this.areaCooldownTimer,
      ultimateCooldownRemaining: this.ultimateCooldownTimer,
      shaderMode: this.shaderMode,
      isSprinting: false,
      isGrounded: this.grounded,
      pointerLocked: this.pointerLocked,
      statsCollapsed: this.statsCollapsed,
      hotbarCollapsed: this.hotbarCollapsed,
      currencyCollapsed: this.currencyCollapsed,
      questCollapsed: this.questCollapsed,
      islandsDiscoveredCount: 3,
      menuOpen: this.menuOpen,
      lastLog: this.lastLog,
      targets,
      damageNumbers,
    });
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (!this.pausedForOverlay) {
      this.stepSimulation(dt);
    }

    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    this.frameId = requestAnimationFrame(this.tick);
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    this.unbindEvents();
    this.textures.dispose();
    this.envTex.dispose();
    this.slashGeo.dispose();
    this.particleGeo.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
