import { useState } from "react";
import { STATUS_COLORS, ALL_STATUSES } from "../utils/status";

export default function TaskCard({
  task,
  tasks,
  onPatch,
  onDelete,
  onAddDependency,
  setSelectedNode,
}) {
  const [depId, setDepId] = useState("");
  const [checking, setChecking] = useState(false);

  const possibleDeps = tasks.filter((t) => t.id !== task.id);

  async function handleAddDependency() {
    if (!depId) return;
    setChecking(true);
    try {
      await onAddDependency(task.id, Number(depId));
      setDepId("");
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="p-4 border rounded-xl bg-white shadow-sm space-y-3">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold">{task.title}</h3>
          <p className="text-sm text-gray-600">{task.description || "—"}</p>
        </div>

        <span
          className={`px-3 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[task.status]}`}
        >
          {task.status}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <label className="text-sm text-gray-700">Status:</label>
        <select
          className="border rounded-lg p-2 text-sm"
          value={task.status}
          onChange={(e) => onPatch(task.id, { status: e.target.value })}
        >
          {ALL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <button
          onClick={() => setSelectedNode(task.id)}
          className="ml-auto px-3 py-2 rounded-lg border text-sm hover:bg-gray-50"
        >
          Highlight in Graph
        </button>
      </div>

      <div className="space-y-2">
        <div className="text-sm font-medium">Dependencies:</div>
        {task.dependencies?.length ? (
          <ul className="text-sm text-gray-700 space-y-1">
            {task.dependencies.map((d) => (
              <li key={d.id} className="flex items-center gap-2">
                <span className="font-mono">#{d.depends_on}</span>
                <span>{d.depends_on_title}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs ${STATUS_COLORS[d.depends_on_status]}`}
                >
                  {d.depends_on_status}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="text-sm text-gray-500">No dependencies</div>
        )}
      </div>

      <div className="flex items-center gap-2">
        <select
          className="border rounded-lg p-2 text-sm flex-1"
          value={depId}
          onChange={(e) => setDepId(e.target.value)}
        >
          <option value="">Add dependency...</option>
          {possibleDeps.map((t) => (
            <option key={t.id} value={t.id}>
              #{t.id} - {t.title}
            </option>
          ))}
        </select>

        <button
          onClick={handleAddDependency}
          disabled={!depId || checking}
          className="px-4 py-2 rounded-lg bg-black text-white text-sm disabled:opacity-50"
        >
          {checking ? "Checking..." : "Add"}
        </button>
      </div>

      <button
        onClick={() => onDelete(task.id)}
        className="px-3 py-2 rounded-lg border text-sm text-red-600 hover:bg-red-50"
      >
        Delete
      </button>
    </div>
  );
}
