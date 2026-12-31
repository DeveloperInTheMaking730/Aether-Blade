import { GodotFileEntry } from '../types/prototype';
import { GODOT_VISUAL_FILES } from './godotVisuals';

const PLAYER_STATS_GD = `class_name PlayerStats
extends Resource

signal stats_changed
signal power_tier_changed(new_tier: int)

@export var max_health: float = 100.0
@export var health: float = 100.0:
	set(value):
		health = clampf(value, 0.0, max_health)
		stats_changed.emit()

@export var max_stamina: float = 100.0
@export var stamina: float = 100.0:
	set(value):
		stamina = clampf(value, 0.0, max_stamina)
		stats_changed.emit()

@export var mastery_xp: int = 0
@export var currency: int = 0
@export var gems: int = 0
@export var research_xp: int = 0
@export var oarfish_kills: int = 0
@export var player_deaths_to_oarfish: int = 0

@export_range(1, 4, 1) var power_tier: int = 1:
	set(value):
		var clamped := clampi(value, 1, 4)
		if clamped != power_tier:
			power_tier = clamped
			power_tier_changed.emit(power_tier)
			stats_changed.emit()

func consume_stamina(amount: float) -> bool:
	if stamina < amount: return false
	stamina -= amount
	return true

func regenerate_stamina(delta: float, rate: float) -> void:
	if stamina < max_stamina:
		stamina = minf(max_stamina, stamina + rate * delta)
`;

const OCEAN_MANAGER_GD = `class_name OceanManager
extends Node3D

## Infinite Stylized Ocean manager tracking player X/Z coordinates.

@export var tile_size: float = 250.0
@export var follow_player: bool = true
var player_ref: Node3D

func _process(_delta: float) -> void:
	if follow_player and player_ref != null:
		global_position.x = player_ref.global_position.x
		global_position.z = player_ref.global_position.z
`;

const ISLAND_STREAMER_GD = `class_name IslandStreamer
extends Node

## Dynamically streams 6 distinct islands within 900 units and queue_frees beyond 1100 units.

@export var island_scene: PackedScene
@export var spawn_radius: float = 900.0
@export var despawn_radius: float = 1100.0

const ISLAND_CONFIGS := [
	{ "name": "Starter Harbor", "pos": Vector3(0, 0, 0), "theme": "harbor" },
	{ "name": "Ember Crag", "pos": Vector3(600, 0, 450), "theme": "ember" },
	{ "name": "Tidefall Atoll", "pos": Vector3(-700, 0, 500), "theme": "tidefall" },
	{ "name": "Basalt Bastion", "pos": Vector3(500, 0, -750), "theme": "basalt" },
	{ "name": "Tempest Spire", "pos": Vector3(-650, 0, -650), "theme": "tempest" },
	{ "name": "Sunken Mythos", "pos": Vector3(1200, 0, 1200), "theme": "sunken", "hidden": true },
]
`;

const ENEMY_MOB_GD = `class_name EnemyMob
extends CharacterBody3D

## Combat island enemy AI: patrol, chase within 25 units, telegraphed melee attack.

@export var max_hp: float = 80.0
@export var attack_range: float = 2.5
var hp: float = 80.0
var target_player: Node3D
var is_patrolling: bool = true
`;

const GIANT_OARFISH_GD = `class_name GiantOarfish
extends CharacterBody3D

## Zero-warning deep ocean multi-segment boss ambushing the player.

@export var max_hp: float = 800.0
var hp: float = 800.0
var boss_scale_mult: float = 1.0

func scale_boss(deaths: int) -> void:
	boss_scale_mult = 1.0 + float(deaths) * 0.2
	max_hp *= boss_scale_mult
	hp = max_hp
`;

const THE_DEALER_GD = `class_name TheDealer
extends StaticBody3D

## Shadowy NPC trading Leviathan Carcasses or Gems for forbidden Abyssal Secret powers.

func interact(player: Node3D) -> void:
	print("[TheDealer] Trade accepted: Abyssal Secret unlocked.")
`;

const GAME_HUD_GD = `class_name GameHUD
extends Control
`;

const GAME_HUD_TSCN = `[gd_scene load_steps=2 format=3 uid="uid://gamehud_v2"]
[ext_resource type="Script" path="res://scripts/GameHUD.gd" id="1_hud"]
[node name="GameHUD" type="Control"]
layout_mode = 3
anchors_preset = 15
anchor_right = 1.0
anchor_bottom = 1.0
script = ExtResource("1_hud")
`;

const SHADER_SWITCHER_GD = `class_name ShaderSwitcher
extends CanvasLayer
`;

const PROJECT_GODOT = `[application]
config/name="Anime Action-RPG Barebones v1"
run/main_scene="res://scenes/MainTest.tscn"
`;

const README_MD = `# Anime Action-RPG Barebones v1
Features: Infinite Ocean, 6 Streamable Islands, Enemy AI & Theme Progression, Giant Oarfish Ambush, and The Dealer.
`;

const BASE_FILES: GodotFileEntry[] = [
  { path: 'scenes/MainTest.tscn', filename: 'MainTest.tscn', category: 'scenes', language: 'tscn', summary: 'Main test environment.', content: '[gd_scene format=3]\n' },
  { path: 'scenes/IslandBase.tscn', filename: 'IslandBase.tscn', category: 'scenes', language: 'tscn', summary: 'Streamable island scene.', content: '[gd_scene format=3]\n\n[node name="IslandBase" type="Node3D"]\n' },
  { path: 'scenes/EnemyMob.tscn', filename: 'EnemyMob.tscn', category: 'scenes', language: 'tscn', summary: 'Combat enemy mob scene.', content: '[gd_scene format=3]\n\n[node name="EnemyMob" type="CharacterBody3D"]\n' },
  { path: 'scenes/GiantOarfish.tscn', filename: 'GiantOarfish.tscn', category: 'scenes', language: 'tscn', summary: 'Giant Oarfish boss scene.', content: '[gd_scene format=3]\n\n[node name="GiantOarfish" type="CharacterBody3D"]\n' },
  { path: 'scenes/TheDealer.tscn', filename: 'TheDealer.tscn', category: 'scenes', language: 'tscn', summary: 'The Dealer NPC scene.', content: '[gd_scene format=3]\n\n[node name="TheDealer" type="StaticBody3D"]\n' },
  { path: 'scripts/OceanManager.gd', filename: 'OceanManager.gd', category: 'scripts', language: 'gdscript', summary: 'Infinite stylized ocean streamer.', content: OCEAN_MANAGER_GD },
  { path: 'scripts/IslandStreamer.gd', filename: 'IslandStreamer.gd', category: 'scripts', language: 'gdscript', summary: 'Streamable 6 islands manager.', content: ISLAND_STREAMER_GD },
  { path: 'scripts/EnemyMob.gd', filename: 'EnemyMob.gd', category: 'scripts', language: 'gdscript', summary: 'Enemy mob AI.', content: ENEMY_MOB_GD },
  { path: 'scripts/GiantOarfish.gd', filename: 'GiantOarfish.gd', category: 'scripts', language: 'gdscript', summary: 'Giant Oarfish boss AI.', content: GIANT_OARFISH_GD },
  { path: 'scripts/TheDealer.gd', filename: 'TheDealer.gd', category: 'scripts', language: 'gdscript', summary: 'The Dealer NPC script.', content: THE_DEALER_GD },
  { path: 'scripts/PlayerStats.gd', filename: 'PlayerStats.gd', category: 'scripts', language: 'gdscript', summary: 'Player stats tracking Oarfish kills and research XP.', content: PLAYER_STATS_GD },
  { path: 'scripts/GameHUD.gd', filename: 'GameHUD.gd', category: 'scripts', language: 'gdscript', summary: 'HUD script.', content: GAME_HUD_GD },
  { path: 'scenes/GameHUD.tscn', filename: 'GameHUD.tscn', category: 'scenes', language: 'tscn', summary: 'HUD scene.', content: GAME_HUD_TSCN },
  { path: 'scripts/ShaderSwitcher.gd', filename: 'ShaderSwitcher.gd', category: 'scripts', language: 'gdscript', summary: 'Shader switcher.', content: SHADER_SWITCHER_GD },
  { path: 'project.godot', filename: 'project.godot', category: 'config', language: 'ini', summary: 'Project config.', content: PROJECT_GODOT },
  { path: 'README.md', filename: 'README.md', category: 'config', language: 'markdown', summary: 'Readme.', content: README_MD },
];

// Visual-kit files replace same-path stubs; new paths are appended.
export const GODOT_FILES: GodotFileEntry[] = [
  ...BASE_FILES.map((f) => ({ ...f, content: GODOT_VISUAL_FILES[f.path] ?? f.content })),
  ...Object.entries(GODOT_VISUAL_FILES)
    .filter(([path]) => !BASE_FILES.some((f) => f.path === path))
    .map(([path, content]): GodotFileEntry => ({
      path,
      filename: path.split('/').pop()!,
      category: 'scripts',
      language: 'gdscript',
      summary: path.endsWith('shader') ? 'Four-mode screen shader.' : 'Playable visual demo.',
      content,
    })),
];
