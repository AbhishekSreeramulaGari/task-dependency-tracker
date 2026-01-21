import { apiFetch } from "./client";

export const TasksAPI = {
  list: () => apiFetch("/tasks/"),
  create: (payload) =>
    apiFetch("/tasks/", { method: "POST", body: JSON.stringify(payload) }),

  patch: (id, payload) =>
    apiFetch(`/tasks/${id}/`, { method: "PATCH", body: JSON.stringify(payload) }),

  delete: (id) => apiFetch(`/tasks/${id}/`, { method: "DELETE" }),

  addDependency: (taskId, dependsOnId) =>
    apiFetch(`/tasks/${taskId}/dependencies/`, {
      method: "POST",
      body: JSON.stringify({ depends_on_id: dependsOnId }),
    }),
};
