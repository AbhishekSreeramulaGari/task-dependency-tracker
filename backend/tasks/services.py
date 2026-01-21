from collections import deque
from django.db import transaction
from .models import Task, TaskDependency


def build_graph():
    """
    Graph adjacency list:
    task -> [depends_on...]
    """
    graph = {}
    for t in Task.objects.all().only("id"):
        graph[t.id] = []

    for dep in TaskDependency.objects.all().only("task_id", "depends_on_id"):
        graph.setdefault(dep.task_id, []).append(dep.depends_on_id)

    return graph


def detect_cycle_path(new_task_id: int, new_depends_on_id: int):
    """
    We are trying to add edge: new_task_id -> new_depends_on_id
    Cycle exists if there's already a path from new_depends_on_id back to new_task_id.
    Return (has_cycle: bool, path: list[int]|None)
    """
    graph = build_graph()
    graph.setdefault(new_task_id, [])
    graph[new_task_id].append(new_depends_on_id)

    target = new_task_id
    start = new_depends_on_id

    visited = set()
    parent = {}  # child -> parent

    stack = [start]
    visited.add(start)
    parent[start] = None

    while stack:
        node = stack.pop()

        if node == target:
            # reconstruct path: target -> ... -> start ??? we need [task, ..., task]
            # We found target starting from start, so path is:
            # target <- ... <- start, reverse it then wrap new_task_id at start/end
            path_nodes = []
            cur = target
            while cur is not None:
                path_nodes.append(cur)
                cur = parent.get(cur)

            path_nodes.reverse()  # start -> ... -> target
            # But requirement expects [task, ..., task]
            # Example adding C->A gives [A,B,C,A]
            # Here: start=A, target=C gives [A,B,C], we wrap back to A
            return True, path_nodes + [start]

        for nxt in graph.get(node, []):
            if nxt not in visited:
                visited.add(nxt)
                parent[nxt] = node
                stack.append(nxt)

    return False, None


def recompute_task_status(task: Task):
    """
    Rules:
    - If ANY dependency is blocked => blocked
    - Else if ALL completed => in_progress
    - Else => pending
    """
    deps = TaskDependency.objects.filter(task=task).select_related("depends_on")

    if not deps.exists():
        # no dependencies: leave as is unless it's blocked for no reason
        return task.status

    statuses = [d.depends_on.status for d in deps]

    if any(s == Task.STATUS_BLOCKED for s in statuses):
        return Task.STATUS_BLOCKED

    if all(s == Task.STATUS_COMPLETED for s in statuses):
        return Task.STATUS_IN_PROGRESS

    return Task.STATUS_PENDING


@transaction.atomic
def cascade_status_updates(changed_task_id: int):
    """
    When task status changes, update all tasks that depend on it,
    and keep propagating.
    """
    queue = deque([changed_task_id])
    seen = set()

    while queue:
        tid = queue.popleft()
        if tid in seen:
            continue
        seen.add(tid)

        # tasks that depend on tid
        dependent_tasks = Task.objects.filter(
            dependencies__depends_on_id=tid
        ).distinct()

        for t in dependent_tasks:
            if t.status == Task.STATUS_COMPLETED:
                # completed stays completed (don't override)
                continue

            new_status = recompute_task_status(t)
            if new_status != t.status:
                t.status = new_status
                t.save(update_fields=["status", "updated_at"])
                queue.append(t.id)
