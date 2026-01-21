import { useEffect, useState } from "react";
import { TasksAPI } from "../api/tasks";
import TaskForm from "../components/TaskForm";
import TaskCard from "../components/TaskCard";
import GraphView from "../components/GraphView";

export default function Dashboard() {
  const [tasks, setTasks] = useState([]);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [creating, setCreating] = useState(false);
  const [msg, setMsg] = useState(null);
  const [selectedNode, setSelectedNode] = useState(null);

  async function loadTasks() {
    setLoadingTasks(true);
    try {
      const data = await TasksAPI.list();
      setTasks(data);
    } catch (e) {
      setMsg({ type: "error", text: e.error });
    } finally {
      setLoadingTasks(false);
    }
  }

  useEffect(() => {
    loadTasks();
  }, []);

  async function handleCreate(payload) {
    setCreating(true);
    setMsg(null);
    try {
      await TasksAPI.create(payload);
      setMsg({ type: "success", text: "Task created" });
      await loadTasks();
    } catch (e) {
      setMsg({ type: "error", text: e.error });
    } finally {
      setCreating(false);
    }
  }

  async function handlePatch(id, payload) {
    setMsg(null);
    try {
      await TasksAPI.patch(id, payload);
      setMsg({ type: "success", text: "Task updated" });
      await loadTasks();
    } catch (e) {
      setMsg({ type: "error", text: e.error });
    }
  }

  async function handleDelete(id) {
    const ok = confirm("Delete this task?");
    if (!ok) return;

    setMsg(null);
    try {
      await TasksAPI.delete(id);
      setMsg({ type: "success", text: "Task deleted" });
      await loadTasks();
    } catch (e) {
      if (e?.extra?.blocked_by) {
        setMsg({
          type: "error",
          text: `Cannot delete. Tasks depend on it: ${e.extra.blocked_by.join(", ")}`,
        });
      } else {
        setMsg({ type: "error", text: e.error });
      }
    }
  }

  async function handleAddDependency(taskId, dependsOnId) {
    setMsg(null);
    try {
      await TasksAPI.addDependency(taskId, dependsOnId);
      setMsg({ type: "success", text: "Dependency added" });
      await loadTasks();
    } catch (e) {
      if (e?.extra?.path) {
        setMsg({
          type: "error",
          text: `Cycle detected: ${e.extra.path.join(" → ")}`,
        });
      } else {
        setMsg({ type: "error", text: e.error });
      }
      throw e;
    }
  }

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Task Dependency Tracker</h1>
          <button
            onClick={loadTasks}
            className="px-4 py-2 rounded-lg border bg-white hover:bg-gray-50"
          >
            Refresh
          </button>
        </header>

        {msg && (
          <div
            className={`p-3 rounded-lg text-sm ${
              msg.type === "success"
                ? "bg-green-100 text-green-800"
                : "bg-red-100 text-red-800"
            }`}
          >
            {msg.text}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <TaskForm onCreate={handleCreate} loading={creating} />
          <GraphView
            tasks={tasks}
            selectedNode={selectedNode}
            setSelectedNode={setSelectedNode}
          />
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold">All Tasks</h2>

          {loadingTasks ? (
            <div className="text-gray-500">Loading tasks...</div>
          ) : tasks.length === 0 ? (
            <div className="text-gray-500">No tasks yet. Create one above.</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {tasks.map((t) => (
                <TaskCard
                  key={t.id}
                  task={t}
                  tasks={tasks}
                  onPatch={handlePatch}
                  onDelete={handleDelete}
                  onAddDependency={handleAddDependency}
                  setSelectedNode={setSelectedNode}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
