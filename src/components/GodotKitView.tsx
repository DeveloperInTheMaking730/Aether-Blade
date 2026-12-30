import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { GODOT_FILES } from '../data/godotKit';
import { GodotFileCategory, GodotFileEntry } from '../types/prototype';
import { triggerDownload } from '../utils/zipExport';
import { SceneTreeView } from './SceneTreeView';

const CATEGORY_LABELS: Record<GodotFileCategory, string> = {
  scenes: 'Scenes (.tscn)',
  scripts: 'Scripts (.gd)',
  shaders: 'Shaders (.gdshader)',
  config: 'Project Config',
};

const CATEGORY_ORDER: GodotFileCategory[] = ['scenes', 'scripts', 'shaders', 'config'];

export function GodotKitView() {
  const [selectedPath, setSelectedPath] = useState<string>(GODOT_FILES[0].path);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const selectedFile: GodotFileEntry =
    GODOT_FILES.find((f) => f.path === selectedPath) ?? GODOT_FILES[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(selectedFile.content);
      setCopiedPath(selectedFile.path);
      window.setTimeout(() => setCopiedPath(null), 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = selectedFile.content;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedPath(selectedFile.path);
      window.setTimeout(() => setCopiedPath(null), 1800);
    }
  };

  return (
    <div className="flex h-full min-h-0 bg-[#0F1115]">
      {/* File Sidebar */}
      <aside className="w-64 shrink-0 border-r border-white/8 bg-[#12151B] overflow-y-auto code-scroll p-4">
        <div className="space-y-6">
          {CATEGORY_ORDER.map((category) => {
            const files = GODOT_FILES.filter((f) => f.category === category);
            return (
              <div key={category}>
                <h3 className="mb-2 px-2 text-xs font-medium text-slate-400">
                  {CATEGORY_LABELS[category]}
                </h3>
                <ul className="space-y-0.5">
                  {files.map((file) => {
                    const active = file.path === selectedFile.path;
                    return (
                      <li key={file.path}>
                        <button
                          type="button"
                          onClick={() => setSelectedPath(file.path)}
                          className={`w-full rounded-md px-2.5 py-2 text-left font-mono text-[12.5px] transition-colors whitespace-nowrap truncate ${
                            active
                              ? 'bg-amber-500/15 text-amber-300'
                              : 'text-slate-300 hover:bg-white/5 hover:text-[#F2F4F8]'
                          }`}
                        >
                          {file.filename}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </aside>

      {/* Main Code & Node Tree Pane */}
      <section className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 bg-[#14171E] px-6 py-4">
          <div className="min-w-0">
            <h2 className="truncate font-mono text-sm font-semibold text-[#F2F4F8]">
              res://{selectedFile.path}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">{selectedFile.summary}</p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1.5 rounded-md border border-white/12 bg-white/5 px-3.5 py-2 text-xs font-medium text-[#F2F4F8] transition-colors hover:bg-white/10 whitespace-nowrap shrink-0"
            >
              {copiedPath === selectedFile.path ? (
                <>
                  <Check className="h-3.5 w-3.5 text-amber-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-slate-300" />
                  <span>Copy File</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => triggerDownload(selectedFile.filename, selectedFile.content)}
              className="flex items-center gap-1.5 rounded-md bg-amber-500 px-3.5 py-2 text-xs font-semibold text-[#0F1115] transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto code-scroll p-6 space-y-6">
          {selectedFile.tree && (
            <div className="rounded-lg border border-white/8 bg-[#14171E] p-5">
              <h3 className="mb-3 text-xs font-semibold text-slate-300">Scene Node Tree</h3>
              <SceneTreeView nodes={selectedFile.tree} />
            </div>
          )}

          <div className="rounded-lg border border-white/8 bg-[#14171E] overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/8 px-4 py-2 text-xs text-slate-400">
              <span>{selectedFile.language.toUpperCase()}</span>
              <span className="tabular-nums font-mono">
                {selectedFile.content.split('\n').length} lines
              </span>
            </div>
            <pre className="overflow-x-auto code-scroll p-5 font-mono text-[12.5px] leading-relaxed text-slate-200">
              <code>{selectedFile.content}</code>
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
}
