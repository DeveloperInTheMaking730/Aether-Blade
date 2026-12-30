const BOAT_GD = `class_name Boat
extends CharacterBody3D

## Simple drivable gray-box boat for ocean traversal.
## Press E near the boat to mount/dismount. WASD steers, Shift boosts speed.

signal mount_state_changed(is_mounted: bool)

@export var max_speed: float = 12.5
@export var boost_multiplier: float = 1.6
@export var turn_speed: float = 3.2
@export var float_amplitude: float = 0.25
@export var float_speed: float = 2.2

@onready var interaction_area: Area3D = $InteractionArea
@onready var boat_mesh: Node3D = $BoatMesh

var is_mounted: bool = false
var current_rider: Player = null
var _time: float = 0.0
var _base_y: float = -1.2


func _ready() -> void:
\tadd_to_group("boat")
\t_base_y = global_position.y
\tif interaction_area != null:
\tif not interaction_area.body_entered.is_connected(_on_body_entered):
\t\t\tinteraction_area.body_entered.connect(_on_body_entered)
\tif not interaction_area.body_exited.is_connected(_on_body_exited):
\t\t\tinteraction_area.body_exited.connect(_on_body_exited)


func _unhandled_input(event: InputEvent) -> void:
\tif event is InputEventKey and event.pressed and not event.echo:
\t\tif event.physical_keycode == KEY_E:
\t\t\tif is_mounted:
\t\t\t\tdismount()
\t\t\telif current_rider != null:
\t\t\t\tmount(current_rider)


func _physics_process(delta: float) -> void:
\t_time += delta
\t# Gentle ocean wave bobbing when unmounted or floating
\tvar target_y := _base_y + sin(_time * float_speed) * float_amplitude
\tif not is_mounted:
\t\tglobal_position.y = lerpf(global_position.y, target_y, delta * 4.0)
\t\tvelocity = Vector3.ZERO
\t\treturn

\tvar input_vec := Input.get_vector("move_left", "move_right", "move_forward", "move_back")
\tvar is_boosting := Input.is_action_pressed("sprint")
\tvar speed := max_speed * (boost_multiplier if is_boosting else 1.0)

\tif abs(input_vec.x) > 0.05:
\t\tapply_rotation(Vector3.UP * -input_vec.x * turn_speed * delta)

\tvar forward := -global_basis.z
\tvar target_vel := forward * (-input_vec.y * speed)
\tvelocity.x = move_toward(velocity.x, target_vel.x, delta * 12.0)
\tvelocity.z = move_toward(velocity.z, target_vel.z, delta * 12.0)
\tvelocity.y = (target_y - global_position.y) * 6.0

\tmove_and_slide()

\tif current_rider != null and is_mounted:
\t\tcurrent_rider.global_position = global_position + Vector3(0.0, 0.9, 0.0)
\t\tcurrent_rider.velocity = Vector3.ZERO


func mount(player: Player) -> void:
\tis_mounted = true
\tcurrent_rider = player
\tplayer.visible = false
\tplayer.set_physics_process(false)
\tprint("[Boat] Mounted boat.")
\tmount_state_changed.emit(true)


func dismount() -> void:
\tif not is_mounted or current_rider == null:
\t\treturn
\tvar player := current_rider
\tis_mounted = false
\tcurrent_rider = null
\tplayer.global_position = global_position + global_basis.z * 2.4 + Vector3(0.0, 0.5, 0.0)
\tplayer.visible = true
\tplayer.set_physics_process(true)
\tprint("[Boat] Dismounted boat.")
\tmount_state_changed.emit(false)


func _on_body_entered(body: Node3D) -> void:
\tif body is Player:
\t\tcurrent_rider = body as Player
\t\tprint("[Boat] Press E to board boat.")


func _on_body_exited(body: Node3D) -> void:
\tstd::if body == current_rider and not is_mounted:
\t\tcurrent_rider = null
`;

const INVISIBLE_ISLAND_GD = `class_name InvisibleIsland
extends Node3D

## First Invisible Mythical Island out in the ocean.
## Starts invisible with disabled collision. Floating skull props + dust mark the perimeter.
## Defeat the hidden Island Essence target (HP=200) to materialize the island and claim the chest!

signal island_materialized

@export var essence_max_hp: float = 200.0
@export var reward_xp: int = 250
@export var reward_currency: int = 100

@onready var terrain_body: StaticBody3D = $TerrainBody
@onready var terrain_collision: CollisionShape3D = $TerrainBody/CollisionShape3D
@onready var island_mesh: MeshInstance3D = $TerrainBody/IslandMesh
@onready var essence_target: StaticBody3D = $EssenceTarget
@onready var mythical_chest: Node3D = $MythicalChest
@onready var dust_particles: GPUParticles3D = $DustParticles
@onready var perimeter_skulls: Node3D = $PerimeterSkulls

var is_materialized: bool = false
var essence_hp: float


func _ready() -> void:
\tadd_to_group("invisible_island")
\tessence_hp = essence_max_hp
\t# Initially hidden and non-solid
\tvisible = false
\tif terrain_collision != null:
\t\tterrain_collision.disabled = true
\tif mythical_chest != null:
\t\tmythical_chest.visible = false
\tif essence_target != null:
\t\tessence_target.visible = true
\t\tessence_target.add_to_group("essence_target")
\tprint("[InvisibleIsland] Initialized hidden mythical island at sea.")


func take_essence_damage(amount: float, attacker: Player = null) -> void:
\tif is_materialized:
\t\treturn
\tessence_hp = maxf(0.0, essence_hp - amount)
\tprint("[InvisibleIsland] Island Essence took %.0f dmg (HP %.0f/%.0f)" % [amount, essence_hp, essence_max_hp])

\tif essence_hp <= 0.0:
\t\tmaterialize_island(attacker)


func materialize_island(attacker: Player = null) -> void:
\tis_materialized = true
\tvisible = true
\tif terrain_collision != null:
\t\tterrain_collision.disabled = false
\tif essence_target != null:
\t\tessence_target.queue_free()
\tif dust_particles != null:
\t\tdust_particles.emitting = false
\tif perimeter_skulls != null:
\t\tperimeter_skulls.queue_free()
\tif mythical_chest != null:
\t\tmythical_chest.visible = true

\tif attacker != null and attacker.stats != null:
\t\tattacker.stats.grant_rewards(reward_xp, reward_currency)

\tprint("[InvisibleIsland] ISLAND MATERIALIZED! Solid collision active, Mythical Chest unlocked (+250 XP, +100 Gold).")
\tisland_materialized.emit()
`;

const BOAT_TSCN = `[gd_scene load_steps=4 format=3 uid="uid://c8aetherboat01"]

[ext_resource type="Script" path="res://scripts/Boat.gd" id="1_boat"]

[sub_resource type="BoxShape3D" id="BoxShape3D_hull"]
size = Vector3(2.4, 1.1, 4.2)

[sub_resource type="BoxMesh" id="BoxMesh_hull"]
size = Vector3(2.4, 1.1, 4.2)

[node name="Boat" type="CharacterBody3D"]
collision_layer = 1
collision_mask = 1
script = ExtResource("1_boat")

[node name="CollisionShape3D" type="CollisionShape3D" parent="."]
transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0.45, 0)
shape = SubResource("BoxShape3D_hull")

[node name="BoatMesh" type="Node3D" parent="."]

[node name="HullMesh" type="MeshInstance3D" parent="BoatMesh"]
transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0.45, 0)
mesh = SubResource("BoxMesh_hull")

[node name="InteractionArea" type="Area3D" parent="."]
collision_layer = 1
collision_mask = 1

[node name="CollisionShape3D" type="CollisionShape3D" parent="InteractionArea"]
transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0.45, 0)
shape = SubResource("BoxShape3D_hull")
`;

const INVISIBLE_ISLAND_TSCN = `[gd_scene load_steps=6 format=3 uid="uid://c8aetherinvisland01"]

[ext_resource type="Script" path="res://scripts/InvisibleIsland.gd" id="1_inv"]
[ext_resource type="PackedScene" path="res://scenes/DummyTarget.tscn" id="2_essence"]

[sub_resource type="BoxShape3D" id="BoxShape3D_terrain"]
size = Vector3(24, 2.0, 24)

[sub_resource type="BoxMesh" id="BoxMesh_terrain"]
size = Vector3(24, 2.0, 24)

[sub_resource type="StandardMaterial3D" id="Mat_mythic"]
albedo_color = Color(0.38, 0.48, 0.65, 1)
roughness = 0.72

[node name="InvisibleIsland" type="Node3D"]
script = ExtResource("1_inv")

[node name="TerrainBody" type="StaticBody3D" parent="."]
transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, -1.0, 0)
collision_layer = 1
collision_mask = 1

[node name="CollisionShape3D" type="CollisionShape3D" parent="TerrainBody"]
shape = SubResource("BoxShape3D_terrain")

[node name="IslandMesh" type="MeshInstance3D" parent="TerrainBody"]
material_override = SubResource("Mat_mythic")
mesh = SubResource("BoxMesh_terrain")

[node name="EssenceTarget" parent="." instance=ExtResource("2_essence")]
transform = Transform3D(1.4, 0, 0, 0, 1.4, 0, 0, 0, 1.4, 0, 1.0, 0)

[node name="MythicalChest" type="Node3D" parent="."]
transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0.2, -6.0)
visible = false

[node name="DustParticles" type="GPUParticles3D" parent="."]
transform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 2.5, 0)
amount = 32
lifetime = 3.5

[node name="PerimeterSkulls" type="Node3D" parent="."]
`;
