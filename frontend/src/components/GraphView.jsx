import { useMemo, useState } from "react";
import { STATUS_COLORS } from "../utils/status";

function statusFill(status) {
  if (status === "pending") return "fill-gray-300";
  if (status === "in_progress") return "fill-blue-300";
  if (status === "completed") return "fill-green-300";
  if (status === "blocked") return "fill-red-300";
  return "fill-gray-300";
}

export default function GraphView({ tasks, selectedNode, setSelectedNode }) {
  const [zoom, setZoom] = useState(1);

  // build adjacency: task -> depends_on
  const edges = useMemo(() => {
    const e = [];
    for (const t of tasks) {
      for (const d of t.dependencies || []) {
        e.push({ from: t.id, to: d.depends_on });
      }
    }
    return e;
  }, [tasks]);

  // simple layout: place tasks in grid
  const positions = useMemo(() => {
  const depMap = new Map();
  tasks.forEach((t) =>
    depMap.set(t.id, (t.dependencies || []).map((d) => d.depends_on))
  );

  const levelMemo = new Map();

  function getLevel(taskId, visiting = new Set()) {
    if (levelMemo.has(taskId)) return levelMemo.get(taskId);
    if (visiting.has(taskId)) return 0;
    visiting.add(taskId);

    const deps = depMap.get(taskId) || [];
    if (deps.length === 0) {
      levelMemo.set(taskId, 0);
      visiting.delete(taskId);
      return 0;
    }

    const lvl = 1 + Math.max(...deps.map((d) => getLevel(d, visiting)));
    levelMemo.set(taskId, lvl);
    visiting.delete(taskId);
    return lvl;
  }

  const levels = {};
  tasks.forEach((t) => {
    const lvl = getLevel(t.id);
    if (!levels[lvl]) levels[lvl] = [];
    levels[lvl].push(t.id);
  });

  const map = {};
  const spacingX = 220;
  const spacingY = 120;

  Object.keys(levels).forEach((lvlStr) => {
    const lvl = Number(lvlStr);
    const ids = levels[lvl];

    ids.forEach((id, idx) => {
      map[id] = {
        x: 150 + idx * spacingX,
        y: 100 + lvl * spacingY,
      };
    });
  });

  return map;
}, [tasks]);


  const highlighted = useMemo(() => {
  if (!selectedNode) return new Set();

  const depMap = new Map();
  tasks.forEach((t) =>
    depMap.set(t.id, (t.dependencies || []).map((d) => d.depends_on))
  );

  const set = new Set([selectedNode]);
  const stack = [selectedNode];

  while (stack.length) {
    const cur = stack.pop();
    const deps = depMap.get(cur) || [];
    for (const d of deps) {
      if (!set.has(d)) {
        set.add(d);
        stack.push(d);
      }
    }
  }

  return set;
}, [selectedNode, tasks]);


  return (
    <div className="p-4 border rounded-xl bg-white shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-lg font-semibold">Dependency Graph</h2>

        <div className="flex items-center gap-2">
          <button
            className="px-3 py-1 border rounded-lg"
            onClick={() => setZoom((z) => Math.max(0.5, z - 0.1))}
          >
            -
          </button>
          <span className="text-sm">Zoom: {Math.round(zoom * 100)}%</span>
          <button
            className="px-3 py-1 border rounded-lg"
            onClick={() => setZoom((z) => Math.min(2, z + 0.1))}
          >
            +
          </button>
          <button
            className="px-3 py-1 border rounded-lg"
            onClick={() => setSelectedNode(null)}
          >
            Clear Highlight
          </button>
        </div>
      </div>

      {tasks.length === 0 ? (
        <div className="text-gray-500 text-sm">No tasks to visualize.</div>
      ) : (
        <svg
          width="100%"
          height="500"
          className="border rounded-lg bg-gray-50"
        >
          <defs>
            <marker
                id="arrow"
                viewBox="0 0 10 10"
                refX="10"
                refY="5"
                markerWidth="8"
                markerHeight="8"
                orient="auto-start-reverse"
            >
                <path d="M 0 0 L 10 5 L 0 10 z" fill="gray" />
            </marker>
            </defs>


          <g transform={`scale(${zoom})`}>
            {/* edges */}
            {edges.map((e, idx) => {
              const a = positions[e.from];
              const b = positions[e.to];
              if (!a || !b) return null;

              const isActive =
                selectedNode && (e.from === selectedNode || e.to === selectedNode);

              return (
                <line
                  key={idx}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  strokeWidth={isActive ? 3 : 2}
                  stroke={isActive ? "black" : "gray"}
                  markerEnd="url(#arrow)"
                />
              );
            })}

            {/* nodes */}
            {tasks.map((t) => {
              const p = positions[t.id];
              if (!p) return null;

              const isSelected = selectedNode === t.id;
              const isHighlighted = highlighted.has(t.id);

              return (
                <g
                  key={t.id}
                  onClick={() => setSelectedNode(t.id)}
                  style={{ cursor: "pointer" }}
                >
                  <rect
                    x={p.x - 70}
                    y={p.y - 28}
                    width={140}
                    height={56}
                    rx={12}
                    className={`${statusFill(t.status)}`}
                    stroke={isSelected ? "black" : isHighlighted ? "black" : "none"}
                    strokeWidth={isSelected ? 3 : isHighlighted ? 2 : 0}
                  />
                  <text
                    x={p.x}
                    y={p.y}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className="text-sm"
                  >
                    #{t.id} {t.title}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      )}
    </div>
  );
}
