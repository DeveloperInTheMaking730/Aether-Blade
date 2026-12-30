import { POWER_TIERS, PowerTierLevel, SHADER_MODES } from '../types/prototype';

const PERF_NOTES = [
  {
    area: 'Renderer Backend',
    setting: 'gl_compatibility (GLES3)',
    detail: 'Avoids Vulkan driver overhead and runs stably on Dell Latitude 5520 Intel Iris Xe.',
  },
  {
    area: 'Post-Process Pipeline',
    setting: 'Single hint_screen_texture pass',
    detail: 'Zero depth/normal prepass; 4-tap luminance Sobel handles cel outlines and sketch contours.',
  },
  {
    area: 'Shader Switching',
    setting: 'Pre-allocated ShaderMaterials',
    detail: 'Materials compile once inside ShaderSwitcher._ready() so pressing 1–4 produces zero frame hitch.',
  },
  {
    area: 'Lighting & Shadows',
    setting: '1 DirectionalLight3D (2048px, 55m)',
    detail: 'Disabled SDFGI, SSAO, and volumetric fog. Uses ProceduralSkyMaterial + WorldEnvironment adjustments.',
  },
  {
    area: 'Projectiles & Dummies',
    setting: 'Unshaded slash mesh + pooled timers',
    detail: 'Slash waves skip PBR lighting math and targets clean up collision immediately on defeat.',
  },
];

export function TierScalingView() {
  const tiers: PowerTierLevel[] = [1, 2, 3, 4];

  return (
    <div className="h-full overflow-y-auto code-scroll bg-[#0F1115] px-8 py-8">
      <div className="mx-auto max-w-5xl space-y-10">
        <section>
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-[#F2F4F8]">Power Tier Scaling Matrix</h2>
              <p className="mt-1 text-sm text-slate-400">
                Press <span className="font-mono text-amber-400">U</span> in the prototype or Godot editor to cycle tiers and log live stats.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-white/8 bg-[#14171E]">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/8 text-xs font-medium text-slate-400">
                  <th className="px-5 py-3.5">Tier</th>
                  <th className="px-5 py-3.5">Speed (m/s)</th>
                  <th className="px-5 py-3.5">Scale</th>
                  <th className="px-5 py-3.5">Damage</th>
                  <th className="px-5 py-3.5">Stamina Cost</th>
                  <th className="px-5 py-3.5">Cooldown</th>
                  <th className="px-5 py-3.5">Range</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6">
                {tiers.map((t) => {
                  const cfg = POWER_TIERS[t];
                  return (
                    <tr key={t} className="transition-colors hover:bg-white/[0.02]">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm"
                            style={{ backgroundColor: cfg.colorHex }}
                          />
                          <div>
                            <div className="font-semibold text-[#F2F4F8]">Tier {t}</div>
                            <div className="text-xs text-slate-400">{cfg.label}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 font-mono tabular-nums text-slate-200">
                        {cfg.speed.toFixed(1)}
                      </td>
                      <td className="px-5 py-4 font-mono tabular-nums text-slate-200">
                        {cfg.scale.toFixed(2)}×
                      </td>
                      <td className="px-5 py-4 font-mono tabular-nums text-amber-300">
                        {cfg.damage}
                      </td>
                      <td className="px-5 py-4 font-mono tabular-nums text-slate-200">
                        {cfg.staminaCost}
                      </td>
                      <td className="px-5 py-4 font-mono tabular-nums text-slate-200">
                        {cfg.cooldown.toFixed(2)}s
                      </td>
                      <td className="px-5 py-4 font-mono tabular-nums text-slate-200">
                        {cfg.range}m
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className="mb-4 text-xl font-semibold text-[#F2F4F8]">Visual Style Modes</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SHADER_MODES.map((m) => (
              <div
                key={m.id}
                className="rounded-lg border border-white/8 bg-[#14171E] p-5"
              >
                <div className="font-mono text-xs text-amber-400">Key {m.key}</div>
                <h3 className="mt-1.5 text-base font-semibold text-[#F2F4F8]">{m.name}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">{m.summary}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="mb-4 text-xl font-semibold text-[#F2F4F8]">
            Dell Latitude 5520 Compatibility Notes
          </h2>
          <div className="divide-y divide-white/8 rounded-lg border border-white/8 bg-[#14171E]">
            {PERF_NOTES.map((note) => (
              <div
                key={note.area}
                className="grid gap-2 px-5 py-4 sm:grid-cols-[190px_230px_1fr] sm:items-baseline sm:gap-6"
              >
                <div className="text-sm font-medium text-[#F2F4F8]">{note.area}</div>
                <div className="font-mono text-xs text-amber-400">{note.setting}</div>
                <div className="text-xs leading-relaxed text-slate-400">{note.detail}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
