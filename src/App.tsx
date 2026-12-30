import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  Lock,
  RotateCcw,
  Swords,
  Unlock,
  Zap,
  Minus,
  Plus,
  Shield,
  Crosshair,
  Coins,
  Gem,
  Skull,
  BookOpen,
  CheckCircle2,
  Circle,
  GripHorizontal,
} from 'lucide-react';
import { GODOT_FILES } from './data/godotKit';
import { PrototypeEngine } from './scene/PrototypeEngine';
import { GodotKitView } from './components/GodotKitView';
import { SceneTreeView } from './components/SceneTreeView';
import { TierScalingView } from './components/TierScalingView';
import {
  HudSnapshot,
  SHADER_MODES,
  ShaderModeId,
  THEME_POWERS,
} from './types/prototype';
import { triggerZipDownload } from './utils/zipExport';

type AppTab = 'prototype' | 'kit' | 'trees' | 'scaling';

const INITIAL_HUD: HudSnapshot = {
  health: 100,
  maxHealth: 100,
  stamina: 100,
  maxStamina: 100,
  masteryXp: 0,
  currency: 0,
  gems: 0,
  researchXp: 0,
  powerTier: 1,
  combatMode: 'melee',
  activePowerIndex: 0,
  isFlightActive: false,
  isAutoDodgeActive: false,
  isTransformed: false,
  oarfishActive: false,
  oarfishHp: 800,
  oarfishMaxHp: 800,
  oarfishKills: 0,
  playerDeathsToOarfish: 0,
  dealerPresent: false,
  islandsDiscoveredCount: 3,
  dashCooldownRemaining: 0,
  teleportCooldownRemaining: 0,
  snipeCooldownRemaining: 0,
  areaCooldownRemaining: 0,
  ultimateCooldownRemaining: 0,
  shaderMode: 1,
  isSprinting: false,
  isGrounded: true,
  pointerLocked: false,
  statsCollapsed: false,
  hotbarCollapsed: false,
  currencyCollapsed: false,
  questCollapsed: false,
  menuOpen: false,
  lastLog: '[Barebones v1] Quest Tracker, Top-Left Gold, Top-Right Gems & Bottom-Right Mode Moves active!',
  targets: [],
  damageNumbers: [],
};

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('prototype');
  const [dockExpanded, setDockExpanded] = useState(true);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Movable panel offsets
  const [questOffset, setQuestOffset] = useState({ x: 0, y: 0 });
  const [statsOffset, setStatsOffset] = useState({ x: 0, y: 0 });
  const [hotbarOffset, setHotbarOffset] = useState({ x: 0, y: 0 });
  const [movesOffset, setMovesOffset] = useState({ x: 0, y: 0 });

  const draggingRef = useRef<string | null>(null);
  const dragStartRef = useRef({ x: 0, y: 0 });

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PrototypeEngine | null>(null);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    try {
      const engine = new PrototypeEngine(mount, (snap) => setHud(snap));
      engineRef.current = engine;
      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch (err) {
      setWebglError(
        err instanceof Error ? err.message : 'Unable to initialize WebGL 3D viewport.'
      );
    }
  }, []);

  useEffect(() => {
    engineRef.current?.setOverlayPaused(activeTab !== 'prototype' || hud.menuOpen);
  }, [activeTab, hud.menuOpen]);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!draggingRef.current) return;
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      dragStartRef.current = { x: e.clientX, y: e.clientY };

      if (draggingRef.current === 'quest') {
        setQuestOffset((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
      } else if (draggingRef.current === 'stats') {
        setStatsOffset((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
      } else if (draggingRef.current === 'hotbar') {
        setHotbarOffset((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
      } else if (draggingRef.current === 'moves') {
        setMovesOffset((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
      }
    };

    const onMouseUp = () => {
      draggingRef.current = null;
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, []);

  const startDrag = (panel: string, e: React.MouseEvent) => {
    draggingRef.current = panel;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    e.stopPropagation();
  };

  useEffect(() => {
    const onKeyH = (e: KeyboardEvent) => {
      if (activeTab !== 'prototype') return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'KeyH' && !e.repeat) {
        engineRef.current?.toggleAllHud();
      } else if (e.code === 'KeyM' && !e.repeat) {
        engineRef.current?.toggleMenu();
      }
    };
    window.addEventListener('keydown', onKeyH);
    return () => window.removeEventListener('keydown', onKeyH);
  }, [activeTab]);

  const handleDownloadProjectZip = () => {
    triggerZipDownload(
      'aether_blade_barebones_v1.zip',
      GODOT_FILES.map((f) => ({ path: f.path, content: f.content }))
    );
  };

  const sceneFiles = GODOT_FILES.filter((f) => f.tree && f.tree.length > 0);
  const isLightPaperMode = hud.shaderMode === 4;
  const activePower = THEME_POWERS[hud.activePowerIndex];

  const navItems: Array<{ id: AppTab; label: string }> = [
    { id: 'prototype', label: 'Live Prototype' },
    { id: 'kit', label: 'Godot 4 Kit' },
    { id: 'trees', label: 'Node Trees' },
    { id: 'scaling', label: 'Tier Scaling' },
  ];

  const specialMovesMap = {
    melee: { z: 'Dragon Punch', x: 'Ground Slam', c: 'Meteor Kick', v: 'Awaken Aura', f: 'Flight' },
    magic: { z: 'Elemental Snipe', x: 'Mana Blast', c: 'Cataclysm Nova', v: 'Awaken Aura', f: 'Flight' },
    sword: { z: 'Crescent Wave', x: 'Bladestorm', c: 'Aether Sever', v: 'Awaken Aura', f: 'Flight' },
    gun: { z: 'Snipe Shot', x: 'Cluster Bomb', c: 'Orbital Laser', v: 'Awaken Aura', f: 'Flight' },
  };
  const currentSpecialMoves = specialMovesMap[hud.combatMode];

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#0F1115] text-[#F2F4F8]">
      {/* Strict 3-Zone Top Bar */}
      <header className="z-30 flex h-13 shrink-0 items-center justify-between gap-8 border-b border-white/8 bg-[#0F1115] px-6">
        <button
          type="button"
          onClick={() => setActiveTab('prototype')}
          className="text-base font-semibold tracking-tight text-[#F2F4F8] whitespace-nowrap shrink-0"
        >
          Aether Blade (Barebones v1)
        </button>

        <nav className="flex items-center gap-6 text-sm font-medium">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative py-1 transition-colors whitespace-nowrap shrink-0 ${
                  active ? 'text-[#F2F4F8]' : 'text-slate-400 hover:text-[#F2F4F8]'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-0 -bottom-[11px] h-[2px] bg-amber-500" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={handleDownloadProjectZip}
            className="flex items-center gap-1.5 rounded-md bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-[#0F1115] transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download ZIP</span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative min-h-0 flex-1 overflow-hidden">
        {/* Live 3D Viewport Layer */}
        <div
          className={`relative h-full w-full ${
            activeTab === 'prototype' ? 'visible' : 'invisible pointer-events-none'
          }`}
        >
          <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

          {webglError && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#14171E] p-8 text-center">
              <h2 className="text-lg font-semibold text-[#F2F4F8]">3D Viewport Unavailable</h2>
              <p className="mt-2 max-w-md text-sm text-slate-400">{webglError}</p>
              <button
                type="button"
                onClick={() => setActiveTab('kit')}
                className="mt-5 rounded-md bg-amber-500 px-4 py-2 text-xs font-semibold text-[#0F1115] hover:bg-amber-400"
              >
                Open Godot 4 Kit
              </button>
            </div>
          )}

          {/* World-space Dummy HP bars & Damage Numbers */}
          <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
            {hud.targets.map((t) => {
              if (!t.visible) return null;
              if (!t.respawning && t.hp >= t.maxHp) return null;
              const pct = Math.max(0, Math.min(100, (t.hp / t.maxHp) * 100));
              return (
                <div
                  key={t.id}
                  className="absolute -translate-x-1/2 -translate-y-full"
                  style={{ left: t.screenX, top: t.screenY }}
                >
                  {t.respawning ? (
                    <div className="w-16 rounded-sm border border-white/15 bg-[#0F1115]/85 p-1">
                      <div className="h-1 w-full overflow-hidden rounded-xs bg-white/10">
                        <div
                          className="h-full bg-amber-400"
                          style={{ width: `${Math.round(t.respawnProgress * 100)}%` }}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="w-16 rounded-sm border border-white/15 bg-[#0F1115]/85 p-1">
                      <div className="h-1.5 w-full overflow-hidden rounded-xs bg-white/15">
                        <div
                          className="h-full bg-orange-400"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {hud.damageNumbers.map((fd) => (
              <div
                key={fd.id}
                className="absolute -translate-x-1/2 -translate-y-1/2 font-mono font-semibold tabular-nums"
                style={{
                  left: fd.screenX,
                  top: fd.screenY,
                  opacity: fd.opacity,
                  color: fd.color,
                  fontSize: fd.isCrit ? '20px' : '15px',
                  textShadow: isLightPaperMode ? 'none' : '0 1px 3px rgba(0,0,0,0.65)',
                }}
              >
                {fd.text}
              </div>
            ))}
          </div>

          {/* Shift-lock center look arrowhead reticle */}
          {hud.pointerLocked && (
            <div
              className="pointer-events-none absolute left-1/2 top-[42%] z-25 -translate-x-1/2 -translate-y-1/2"
              aria-hidden="true"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 2.5L20 19L12 14.8L4 19L12 2.5Z"
                  fill={isLightPaperMode ? '#18181C' : '#F8FAFC'}
                  stroke={isLightPaperMode ? '#F1EBDF' : '#0F1115'}
                  strokeWidth="1.75"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          )}

          {/* Giant Oarfish Boss Banner if Active */}
          {hud.oarfishActive && (
            <div className="absolute top-16 left-1/2 z-25 -translate-x-1/2 w-96 rounded-xl border border-rose-500/50 bg-[#12151B]/95 p-3 text-center shadow-2xl">
              <div className="flex items-center justify-center gap-2 text-xs font-semibold text-rose-400">
                <Skull className="h-4 w-4 animate-pulse" />
                <span>ZERO-WARNING BOSS AMBUSH: GIANT OARFISH</span>
              </div>
              <div className="mt-2 space-y-1">
                <div className="flex justify-between font-mono text-[11px] text-slate-300">
                  <span>Boss HP</span>
                  <span>{Math.round(hud.oarfishHp)} / {hud.oarfishMaxHp}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-rose-600 transition-all"
                    style={{ width: `${(hud.oarfishHp / hud.oarfishMaxHp) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TOP-LEFT CORNER: QUEST TRACKER & GOLD (MOVABLE)                           */}
          {/* ========================================================================= */}
          <div
            className="absolute z-20 w-80 rounded-xl border border-amber-500/30 bg-[#12151B]/92 p-4 shadow-xl backdrop-blur-sm select-none"
            style={{
              left: `calc(24px + ${questOffset.x}px)`,
              top: `calc(20px + ${questOffset.y}px)`,
            }}
          >
            <div
              className="flex items-center justify-between pb-2 border-b border-white/8 cursor-grab active:cursor-grabbing"
              onMouseDown={(e) => startDrag('quest', e)}
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                <GripHorizontal className="h-4 w-4 text-slate-400" />
                <span>Quest Tracker & Gold ({hud.currency} Coins)</span>
              </div>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleQuestPanel()}
                className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-[#F2F4F8] transition-colors"
              >
                {hud.questCollapsed ? <Plus className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
              </button>
            </div>

            <div
              className={`grid transition-all duration-300 ease-in-out overflow-hidden ${
                hud.questCollapsed ? 'grid-rows-[0fr] opacity-0 mt-0' : 'grid-rows-[1fr] opacity-100 mt-3'
              }`}
            >
              <div className="overflow-hidden space-y-2.5 text-xs text-slate-300">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-[#F2F4F8]">Starter Harbor</span>
                    <p className="text-[11px] text-slate-400">Explore baseline sanctuary & shipwrights.</p>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-[#F2F4F8]">Streamable Islands (3/6)</span>
                    <p className="text-[11px] text-slate-400">Visit Ember Crag, Tidefall Atoll & Basalt Bastion.</p>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <Circle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-[#F2F4F8]">Sunken Mythos (Hidden)</span>
                    <p className="text-[11px] text-slate-400">Locate invisible island and shatter its Essence core.</p>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <Skull className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-[#F2F4F8]">Defeat Giant Oarfish</span>
                    <p className="text-[11px] text-slate-400">Survive deep ocean zero-warning ambush (Press O).</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ========================================================================= */}
          {/* TOP-RIGHT CORNER: GEMS COUNTER                                            */}
          {/* ========================================================================= */}
          <div className="absolute top-5 right-6 z-25 flex items-center gap-2 rounded-xl border border-purple-500/40 bg-[#12151B]/92 px-4 py-2 shadow-xl backdrop-blur-sm font-mono text-xs">
            <Gem className="h-4 w-4 text-purple-400 shrink-0 animate-pulse" />
            <span className="text-slate-400">Gems:</span>
            <span className="font-semibold text-purple-300">{hud.gems}</span>
          </div>

          {/* Bottom-Left: StatsPanel */}
          <div
            className="absolute z-20 w-72 rounded-xl border border-white/12 bg-[#12151B]/92 p-4 shadow-xl backdrop-blur-sm select-none"
            style={{
              left: `calc(24px + ${statsOffset.x}px)`,
              bottom: `calc(80px - ${statsOffset.y}px)`,
            }}
          >
            <div
              className="flex items-center justify-between pb-2 border-b border-white/8 cursor-grab active:cursor-grabbing"
              onMouseDown={(e) => startDrag('stats', e)}
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-[#F2F4F8]">
                <GripHorizontal className="h-4 w-4 text-slate-400" />
                <Shield className="h-4 w-4 text-amber-400" />
                <span>Player Stats & Research</span>
              </div>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleStatsPanel()}
                className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-[#F2F4F8] transition-colors"
              >
                {hud.statsCollapsed ? <Plus className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
              </button>
            </div>

            <div
              className={`grid transition-all duration-300 ease-in-out overflow-hidden ${
                hud.statsCollapsed ? 'grid-rows-[0fr] opacity-0 mt-0' : 'grid-rows-[1fr] opacity-100 mt-3'
              }`}
            >
              <div className="overflow-hidden space-y-3 text-xs">
                <div className="space-y-1">
                  <div className="flex justify-between font-mono text-[11px] text-slate-300">
                    <span>Health</span>
                    <span>{Math.round(hud.health)} / {hud.maxHealth}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full bg-rose-500 transition-all"
                      style={{ width: `${(hud.health / hud.maxHealth) * 100}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between font-mono text-[11px] text-slate-300">
                    <span>Energy / Stamina</span>
                    <span>{Math.round(hud.stamina)} / {hud.maxStamina}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full bg-sky-400 transition-all"
                      style={{ width: `${(hud.stamina / hud.maxStamina) * 100}%` }}
                    />
                  </div>
                </div>

                <div className="border-t border-white/8 pt-2 space-y-1 font-mono text-[11px] text-slate-300">
                  <div className="flex justify-between">
                    <span>Research XP:</span>
                    <strong className="text-purple-400">{hud.researchXp} XP</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Oarfish Kills:</span>
                    <strong className="text-rose-400">{hud.oarfishKills}</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom-Middle: HotbarPanel */}
          <div
            className="absolute z-20 rounded-xl border border-white/12 bg-[#12151B]/92 p-4 shadow-xl backdrop-blur-sm select-none"
            style={{
              left: `calc(50% + ${hotbarOffset.x}px)`,
              bottom: `calc(80px - ${hotbarOffset.y}px)`,
              transform: 'translateX(-50%)',
            }}
          >
            <div
              className="flex items-center justify-between pb-2 border-b border-white/8 gap-8 cursor-grab active:cursor-grabbing"
              onMouseDown={(e) => startDrag('hotbar', e)}
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-[#F2F4F8]">
                <GripHorizontal className="h-4 w-4 text-slate-400" />
                <Crosshair className="h-4 w-4 text-sky-400" />
                <span>Combat Modes & Menu (M key)</span>
              </div>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleHotbarPanel()}
                className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-[#F2F4F8] transition-colors"
              >
                {hud.hotbarCollapsed ? <Plus className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
              </button>
            </div>

            <div
              className={`grid transition-all duration-300 ease-in-out overflow-hidden ${
                hud.hotbarCollapsed ? 'grid-rows-[0fr] opacity-0 mt-0' : 'grid-rows-[1fr] opacity-100 mt-3'
              }`}
            >
              <div className="overflow-hidden flex items-center gap-3">
                <div
                  className={`flex flex-col items-center justify-center rounded-lg border px-3 py-2 text-center transition-colors ${
                    hud.combatMode === 'melee' ? 'border-amber-500 bg-amber-500/15 text-amber-300' : 'border-white/10 bg-white/5 text-slate-300'
                  }`}
                >
                  <span className="text-[10px] text-slate-400 font-mono">[1] Melee</span>
                  <span className="mt-0.5 text-xs font-semibold">Punches</span>
                </div>

                <div
                  className={`flex flex-col items-center justify-center rounded-lg border px-3 py-2 text-center transition-colors ${
                    hud.combatMode === 'magic' ? 'border-purple-500 bg-purple-500/15 text-purple-300' : 'border-white/10 bg-white/5 text-slate-300'
                  }`}
                  style={{ borderColor: hud.combatMode === 'magic' ? activePower.colorHex : undefined }}
                >
                  <span className="text-[10px] text-slate-400 font-mono">[2/Tab] Magic</span>
                  <span className="mt-0.5 text-xs font-semibold truncate max-w-[110px]" style={{ color: activePower.colorHex }}>
                    {activePower.name}
                  </span>
                </div>

                <div
                  className={`flex flex-col items-center justify-center rounded-lg border px-3 py-2 text-center transition-colors ${
                    hud.combatMode === 'sword' ? 'border-sky-500 bg-sky-500/15 text-sky-300' : 'border-white/10 bg-white/5 text-slate-300'
                  }`}
                >
                  <span className="text-[10px] text-slate-400 font-mono">[3] Sword</span>
                  <span className="mt-0.5 text-xs font-semibold">Slash Combo</span>
                </div>

                <div
                  className={`flex flex-col items-center justify-center rounded-lg border px-3 py-2 text-center transition-colors ${
                    hud.combatMode === 'gun' ? 'border-rose-500 bg-rose-500/15 text-rose-300' : 'border-white/10 bg-white/5 text-slate-300'
                  }`}
                >
                  <span className="text-[10px] text-slate-400 font-mono">[4] Gun</span>
                  <span className="mt-0.5 text-xs font-semibold">Rapid Shots</span>
                </div>
              </div>
            </div>
          </div>

          {/* ========================================================================= */}
          {/* BOTTOM-RIGHT CORNER: Z / X / C / V / F MOVES FOR ACTIVE COMBAT MODE       */}
          {/* ========================================================================= */}
          <div
            className="absolute z-20 w-72 rounded-xl border border-white/12 bg-[#12151B]/92 p-4 shadow-xl backdrop-blur-sm select-none"
            style={{
              right: `calc(24px - ${movesOffset.x}px)`,
              bottom: `calc(80px - ${movesOffset.y}px)`,
            }}
          >
            <div
              className="flex items-center justify-between pb-2 border-b border-white/8 cursor-grab active:cursor-grabbing"
              onMouseDown={(e) => startDrag('moves', e)}
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-[#F2F4F8]">
                <GripHorizontal className="h-4 w-4 text-slate-400" />
                <Zap className="h-4 w-4 text-amber-400" />
                <span className="capitalize">{hud.combatMode} Moves (Z, X, C, V, F)</span>
              </div>
            </div>

            <div className="mt-3 space-y-2 font-mono text-[11px]">
              <div className="flex items-center justify-between rounded bg-white/5 px-2.5 py-1.5">
                <span className="text-slate-400">Z:</span>
                <span className="text-amber-300 font-semibold">{currentSpecialMoves.z}</span>
              </div>
              <div className="flex items-center justify-between rounded bg-white/5 px-2.5 py-1.5">
                <span className="text-slate-400">X:</span>
                <span className="text-orange-300 font-semibold">{currentSpecialMoves.x}</span>
              </div>
              <div className="flex items-center justify-between rounded bg-white/5 px-2.5 py-1.5">
                <span className="text-slate-400">C:</span>
                <span className="text-purple-300 font-semibold">{currentSpecialMoves.c}</span>
              </div>
              <div className="flex items-center justify-between rounded bg-white/5 px-2.5 py-1.5">
                <span className="text-slate-400">V:</span>
                <span className="text-emerald-300 font-semibold">{currentSpecialMoves.v}</span>
              </div>
              <div className="flex items-center justify-between rounded bg-white/5 px-2.5 py-1.5">
                <span className="text-slate-400">F:</span>
                <span className="text-sky-300 font-semibold">{currentSpecialMoves.f}</span>
              </div>
            </div>
          </div>

          {/* M Key Menu Modal */}
          {hud.menuOpen && (
            <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 p-6 backdrop-blur-md">
              <div className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#14171E] p-6 shadow-2xl max-h-[90vh] overflow-y-auto code-scroll">
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <div className="flex items-center gap-2 text-base font-semibold text-[#F2F4F8]">
                    <BookOpen className="h-5 w-5 text-amber-400" />
                    <span>Theme Research, Quick Actions & Loadout Menu (M key)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.toggleMenu()}
                    className="rounded-md bg-white/10 px-3 py-1 text-xs text-slate-300 hover:bg-white/20"
                  >
                    Close (M)
                  </button>
                </div>

                <div className="mt-6 space-y-6">
                  <div>
                    <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Quick Actions & Shortcuts</h3>
                    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/5 p-3">
                      <div className="flex items-center gap-1 rounded-md bg-white/[0.04] p-1">
                        {SHADER_MODES.map((mode) => {
                          const active = hud.shaderMode === mode.id;
                          return (
                            <button
                              key={mode.id}
                              type="button"
                              onClick={() => engineRef.current?.setShaderMode(mode.id as ShaderModeId)}
                              className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                                active ? 'bg-amber-500 text-[#0F1115]' : 'text-slate-300 hover:bg-white/8 hover:text-[#F2F4F8]'
                              }`}
                            >
                              {mode.key} {mode.shortName}
                            </button>
                          );
                        })}
                      </div>

                      <div className="h-6 w-px bg-white/10" />

                      <button
                        type="button"
                        onClick={() => engineRef.current?.triggerAttack()}
                        className="flex items-center gap-1 rounded-md border border-white/12 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#F2F4F8] hover:bg-white/10"
                      >
                        <Swords className="h-3.5 w-3.5 text-slate-300" />
                        <span>Attack</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => engineRef.current?.triggerOarfishAmbush()}
                        className="flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/12 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
                      >
                        <Skull className="h-3.5 w-3.5" />
                        <span>Oarfish Ambush (O)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => engineRef.current?.togglePointerLock()}
                        className="flex items-center gap-1 rounded-md border border-white/12 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10"
                      >
                        {hud.pointerLocked ? <Unlock className="h-3.5 w-3.5 text-amber-400" /> : <Lock className="h-3.5 w-3.5 text-slate-300" />}
                        <span>{hud.pointerLocked ? 'Unlock Mouse' : 'Lock Mouse'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => engineRef.current?.resetPrototype()}
                        className="flex items-center gap-1 rounded-md border border-white/12 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Reset</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Premade Starter Loadouts</h3>
                    <div className="mt-3 grid grid-cols-3 gap-3">
                      <button
                        type="button"
                        onClick={() => engineRef.current?.selectStarterLoadout('rookie')}
                        className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-left hover:bg-amber-500/20 transition-colors"
                      >
                        <div className="font-semibold text-amber-300 text-sm">Rookie Brawler</div>
                        <div className="mt-1 text-[11px] text-slate-400">Fast close-range martial arts combo.</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => engineRef.current?.selectStarterLoadout('sword')}
                        className="rounded-xl border border-sky-500/40 bg-sky-500/10 p-3 text-left hover:bg-sky-500/20 transition-colors"
                      >
                        <div className="font-semibold text-sky-300 text-sm">Tide Swordsman</div>
                        <div className="mt-1 text-[11px] text-slate-400">3-hit slash waves.</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => engineRef.current?.selectStarterLoadout('caster')}
                        className="rounded-xl border border-purple-500/40 bg-purple-500/10 p-3 text-left hover:bg-purple-500/20 transition-colors"
                      >
                        <div className="font-semibold text-purple-300 text-sm">Sea Caster</div>
                        <div className="mt-1 text-[11px] text-slate-400">Elemental magic spells & AoE.</div>
                      </button>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Theme Research Tree & Powers</h3>
                    <div className="mt-3 grid grid-cols-2 gap-3">
                      {THEME_POWERS.map((tp) => (
                        <div key={tp.id} className="rounded-xl border border-white/10 bg-white/5 p-3.5 flex items-center justify-between">
                          <div>
                            <div className="font-semibold text-sm" style={{ color: tp.colorHex }}>{tp.name}</div>
                            <div className="text-[11px] text-slate-400 capitalize">Theme: {tp.theme} · Dmg {tp.baseDmg}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              engineRef.current?.cycleMagicPower();
                            }}
                            className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-[#0F1115] hover:bg-amber-400 transition-colors"
                          >
                            Equip
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Discreet Godot print log line */}
          <div className="pointer-events-none absolute bottom-5 left-6 z-20 hidden max-w-sm truncate rounded-md border border-white/10 bg-[#0F1115]/80 px-3 py-1.5 font-mono text-[11px] text-slate-300 xl:block">
            {hud.lastLog}
          </div>
        </div>

        {/* Godot 4 Kit Code Browser */}
        {activeTab === 'kit' && (
          <div className="absolute inset-0 z-20">
            <GodotKitView />
          </div>
        )}

        {/* Scene Node Trees Overview */}
        {activeTab === 'trees' && (
          <div className="absolute inset-0 z-20 overflow-y-auto code-scroll bg-[#0F1115] px-8 py-8">
            <div className="mx-auto max-w-5xl space-y-6">
              <div>
                <h2 className="text-xl font-semibold text-[#F2F4F8]">Godot 4 Scene Node Trees</h2>
                <p className="mt-1 text-sm text-slate-400">
                  Exact hierarchy for every scene file included in the downloadable project archive.
                </p>
              </div>
              <div className="grid gap-5 lg:grid-cols-2">
                {sceneFiles.map((file) => (
                  <div
                    key={file.path}
                    className="rounded-lg border border-white/8 bg-[#14171E] p-5"
                  >
                    <div className="mb-1 font-mono text-sm font-semibold text-[#F2F4F8]">
                      res://{file.path}
                    </div>
                    <p className="mb-4 text-xs text-slate-400">{file.summary}</p>
                    {file.tree && <SceneTreeView nodes={file.tree} />}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tier Scaling & Compatibility Reference */}
        {activeTab === 'scaling' && (
          <div className="absolute inset-0 z-20">
            <TierScalingView />
          </div>
        )}
      </main>
    </div>
  );
}
