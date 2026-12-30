import { SceneTreeNode } from '../types/prototype';

interface SceneTreeViewProps {
  nodes: SceneTreeNode[];
  depth?: number;
}

export function SceneTreeView({ nodes, depth = 0 }: SceneTreeViewProps) {
  return (
    <ul className={depth === 0 ? 'space-y-1 font-mono text-[13px]' : 'ml-5 mt-1 space-y-1 border-l border-white/10 pl-3.5'}>
      {nodes.map((node, idx) => (
        <li key={`${node.name}-${idx}`}>
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 py-0.5">
            <span className="font-medium text-[#F2F4F8]">{node.name}</span>
            <span className="text-xs text-slate-400">{node.type}</span>
            {node.script && (
              <>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="text-xs text-amber-400">{node.script}</span>
              </>
            )}
            {node.note && (
              <>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="font-sans text-xs text-slate-500">{node.note}</span>
              </>
            )}
          </div>
          {node.children && node.children.length > 0 && (
            <SceneTreeView nodes={node.children} depth={depth + 1} />
          )}
        </li>
      ))}
    </ul>
  );
}
