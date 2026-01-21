# DECISIONS.md — Task Dependency Tracker

## 1) Data Model Choice
I used two models:

- **Task**
  - Stores task details and status (`pending`, `in_progress`, `completed`, `blocked`)
- **TaskDependency**
  - Represents a directed dependency relationship between tasks:
    - `task` → `depends_on`
    - Meaning: **task cannot be worked on until depends_on is completed**

This structure keeps the schema minimal while still supporting multiple dependencies per task.

---

## 2) Circular Dependency Detection Approach
Task dependencies form a **directed graph**.

When adding a new dependency edge:

`task → depends_on`

a circular dependency exists if there is already a path from:

`depends_on → ... → task`

So before saving a new dependency, I run a **DFS traversal** starting from `depends_on` and check whether `task` is reachable.

### Why DFS?
- DFS is simple to implement
- Works efficiently for the expected dataset size (20–30 tasks)
- Makes it easy to detect reachability in a graph

### Returning the cycle path
To return the exact cycle path (example: `[1, 3, 5, 1]`), I track parent pointers during DFS.
If `task` is reached, I reconstruct the path and return it in the API response.

### Time Complexity
Let:
- **V** = number of tasks
- **E** = number of dependencies

Cycle check DFS runs in:

- **Time:** `O(V + E)` per dependency insertion
- **Space:** `O(V)` for visited + parent tracking

---

## 3) Auto Status Update Design
Task status is derived from dependency status using these rules:

- If **ANY dependency is `blocked`** → task becomes `blocked`
- If **ALL dependencies are `completed`** → task becomes `in_progress`
- If dependencies exist but not all completed → task remains `pending`

I recompute a task’s status using its current dependency states instead of trying to manually track transitions.
This makes the logic deterministic and avoids bugs from partial updates.

---

## 4) Cascading Updates (Dependent Tasks)
When a task status changes (especially when a task becomes `completed`), other tasks that depend on it may become eligible to start.

To handle this, I update dependent tasks using a queue-based approach (BFS-style):
- Find tasks that depend on the updated task
- Recompute their statuses
- Continue propagating updates until no more changes occur

This ensures status updates remain consistent across multiple levels of dependencies.

---

## 5) Frontend Graph Visualization Decision
For the dependency visualization, I used **SVG** instead of external graph libraries.

Reasons:
- No external visualization libraries allowed (D3/Cytoscape not permitted)
- SVG is easy to implement for nodes + arrow edges
- Supports click interaction and zoom scaling cleanly

The graph layout is intentionally simple and optimized for clarity rather than complex force-directed physics.
