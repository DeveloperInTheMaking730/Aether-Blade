// Godot 4.8 stable: playable visual demo + the four render modes (ported from postShaders.ts).
const SHADER = `shader_type canvas_item;
uniform sampler2D screen_tex : hint_screen_texture, filter_linear;
uniform int mode = 2;
uniform float rush = 0.0;

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float hash(float n) { return fract(sin(n * 91.3458) * 47453.5453); }

void fragment() {
    vec2 uv = SCREEN_UV;
    vec2 px = SCREEN_PIXEL_SIZE * 1.2;
    vec3 c = texture(screen_tex, uv).rgb;
    vec3 n = texture(screen_tex, uv - vec2(0.0, px.y)).rgb;
    vec3 s = texture(screen_tex, uv + vec2(0.0, px.y)).rgb;
    vec3 e = texture(screen_tex, uv + vec2(px.x, 0.0)).rgb;
    vec3 w = texture(screen_tex, uv - vec2(px.x, 0.0)).rgb;
    float l = luma(c);
    float edge = smoothstep(0.14, 0.26, length(e - w) + length(s - n));
    vec3 o = c;
    if (mode == 1) { // Realistic
        o = c + (c - (n + s + e + w) * 0.25) * 0.35;
        o = clamp((o - 0.11) / 0.86, 0.0, 1.0);
        o += o * smoothstep(0.65, 0.95, l) * 0.18;
    } else if (mode == 2) { // Anime cel: pitch black shadows
        float band = l >= 0.72 ? 1.08 : (l >= 0.42 ? 0.6 : 0.0);
        o = c * band / max(l, 0.08);
        o = mix(vec3(luma(o)), o, 1.45);
        o = mix(o, vec3(0.0), edge);
        o += vec3(0.1, 0.28, 0.55) * edge * (1.0 - step(0.42, l));
    } else if (mode == 3) { // Cartoon
        o = floor(c * 7.0 + 0.5) / 7.0;
        o *= smoothstep(0.24, 0.40, l);
        o += o * smoothstep(0.68, 0.82, l) * 0.25;
        o = mix(o, vec3(0.0), edge * 0.7);
    } else { // Pencil sketch
        vec2 p = FRAGCOORD.xy + hash(floor(TIME * 10.0)) * 3.0;
        float ink = edge + (1.0 - smoothstep(0.24, 0.34, l));
        if (l < 0.82) ink += step(0.7, fract((p.x + p.y) / 7.0)) * 0.4;
        if (l < 0.62) ink += step(0.65, fract((p.x - p.y) / 6.0)) * 0.5;
        o = mix(vec3(1.0, 0.98, 0.94), vec3(0.0), clamp(ink, 0.0, 1.0));
    }
    // anime speed lines
    vec2 d = (uv - 0.5) * vec2(SCREEN_PIXEL_SIZE.y / SCREEN_PIXEL_SIZE.x, 1.0);
    float a = (atan(d.y, d.x) / TAU + 0.5) * 150.0;
    float r = hash(floor(a) + floor(TIME * 18.0) * 13.0);
    float line = step(0.72, r) * (1.0 - abs(fract(a) - 0.5) * 2.0) * smoothstep(0.34, 0.8, length(d) - r * 0.12);
    o = mix(o, vec3(mode == 4 ? 0.0 : 1.0), line * rush * 0.8);
    COLOR = vec4(clamp(o, 0.0, 1.0), 1.0);
}
`;

const SWITCHER = `class_name ShaderSwitcher
extends CanvasLayer
## Keys 1-4 switch render mode. Lowers 3D resolution when frames drop.

var mat := ShaderMaterial.new()
var _timer := 0.0

func _ready() -> void:
    mat.shader = load("res://shaders/style_post.gdshader")
    var rect := ColorRect.new()
    rect.material = mat
    rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
    add_child(rect)
    rect.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

func _unhandled_key_input(event: InputEvent) -> void:
    if event.pressed and event.keycode >= KEY_1 and event.keycode <= KEY_4:
        mat.set_shader_parameter("mode", event.keycode - KEY_0)

func set_rush(value: float) -> void:
    mat.set_shader_parameter("rush", value)

func _process(delta: float) -> void:
    _timer += delta
    if _timer < 1.0:
        return
    _timer = 0.0
    var fps := Engine.get_frames_per_second()
    var vp := get_viewport()
    if fps < 48.0:
        vp.scaling_3d_scale = maxf(0.6, vp.scaling_3d_scale - 0.1)
    elif fps > 57.0:
        vp.scaling_3d_scale = minf(1.0, vp.scaling_3d_scale + 0.05)
`;

const DEMO = `extends Node3D
## Visual demo: WASD move, Space dash, 1-4 render mode.

var player: MeshInstance3D
var camera := Camera3D.new()
var fx := ShaderSwitcher.new()
var dash := 0.0
var rush := 0.0
var facing := Vector3.FORWARD

func _ready() -> void:
    var env := Environment.new()
    env.background_mode = Environment.BG_COLOR
    env.background_color = Color(0.45, 0.72, 1.0)
    env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
    env.ambient_light_color = Color(0.25, 0.3, 0.45)
    var world := WorldEnvironment.new()
    world.environment = env
    add_child(world)
    var sun := DirectionalLight3D.new()
    sun.rotation_degrees = Vector3(-42, 40, 0)
    sun.light_energy = 1.3
    sun.shadow_enabled = true
    add_child(sun)
    _box(Vector3(60, 1, 60), Vector3(0, -0.5, 0), Color(0.45, 0.68, 0.4))
    for i in 8:
        var angle := TAU * i / 8.0
        _box(Vector3(1.2, 2.4, 1.2), Vector3(cos(angle) * 9.0, 1.2, sin(angle) * 9.0), Color.from_hsv(i / 8.0, 0.7, 0.95))
    player = _mesh(CapsuleMesh.new(), Vector3(0, 1, 0), Color(1.0, 0.75, 0.2))
    camera.position = Vector3(0, 5, 11)
    camera.rotation_degrees.x = -20
    add_child(camera)
    add_child(fx)

func _box(size: Vector3, pos: Vector3, color: Color) -> void:
    var box := BoxMesh.new()
    box.size = size
    _mesh(box, pos, color)

func _mesh(mesh: Mesh, pos: Vector3, color: Color) -> MeshInstance3D:
    var node := MeshInstance3D.new()
    var mat := StandardMaterial3D.new()
    mat.albedo_color = color
    node.mesh = mesh
    node.material_override = mat
    node.position = pos
    add_child(node)
    return node

func _key(code: Key) -> float:
    return 1.0 if Input.is_physical_key_pressed(code) else 0.0

func _process(delta: float) -> void:
    var move := Vector3(_key(KEY_D) - _key(KEY_A), 0, _key(KEY_S) - _key(KEY_W)).normalized()
    if move != Vector3.ZERO:
        facing = move
    if Input.is_physical_key_pressed(KEY_SPACE) and dash <= -0.3:
        dash = 0.2
    dash -= delta
    player.position += (facing * 34.0 if dash > 0.0 else move * 12.0) * delta
    player.position = player.position.clamp(Vector3(-29, 1, -29), Vector3(29, 1, 29))
    rush = lerpf(rush, 1.0 if dash > 0.0 else 0.0, minf(1.0, delta * 14.0))
    fx.set_rush(rush)
    camera.position = camera.position.lerp(player.position + Vector3(0, 4, 11), minf(1.0, delta * 10.0))
    camera.fov = 70.0 + rush * 12.0
`;

export const GODOT_VISUAL_FILES: Record<string, string> = {
  'shaders/style_post.gdshader': SHADER,
  'scripts/ShaderSwitcher.gd': SWITCHER,
  'scripts/VisualDemo.gd': DEMO,
  'scenes/MainTest.tscn': `[gd_scene load_steps=2 format=3]

[ext_resource type="Script" path="res://scripts/VisualDemo.gd" id="1"]

[node name="MainTest" type="Node3D"]
script = ExtResource("1")
`,
  'project.godot': `config_version=5

[application]
config/name="Aether Blade"
run/main_scene="res://scenes/MainTest.tscn"
config/features=PackedStringArray("4.8", "GL Compatibility")

[rendering]
renderer/rendering_method="gl_compatibility"
renderer/rendering_method.mobile="gl_compatibility"
anti_aliasing/quality/msaa_3d=1
`,
  'README.md': `# Aether Blade - Godot 4.8 stable kit

Open project.godot in Godot 4.8 and press F5.
WASD move, Space dash, 1-4 render mode (Realistic, Anime, Cartoon, Sketch).

The playable scene is a visual demo. The other scenes and gameplay scripts are still starter stubs.
`,
};
