from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Task, TaskDependency
from .serializers import TaskSerializer, TaskDependencySerializer
from .services import detect_cycle_path, cascade_status_updates, recompute_task_status


class TaskViewSet(viewsets.ModelViewSet):
    queryset = Task.objects.all().order_by("-created_at")
    serializer_class = TaskSerializer

    def partial_update(self, request, *args, **kwargs):
        task = self.get_object()

        old_status = task.status
        serializer = self.get_serializer(task, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()

        # if completed, cascade update dependents
        if old_status != task.status:
            cascade_status_updates(task.id)

        return Response(serializer.data)

    def destroy(self, request, *args, **kwargs):
        task = self.get_object()

        dependents = Task.objects.filter(dependencies__depends_on=task).distinct()
        if dependents.exists():
            return Response(
                {
                    "error": "Cannot delete task. Other tasks depend on this.",
                    "blocked_by": list(dependents.values_list("id", flat=True)),
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        return super().destroy(request, *args, **kwargs)

    @action(detail=True, methods=["post"], url_path="dependencies")
    def add_dependency(self, request, pk=None):
        task = self.get_object()
        depends_on_id = request.data.get("depends_on_id")

        if not depends_on_id:
            return Response({"error": "depends_on_id is required"}, status=400)

        try:
            depends_on_id = int(depends_on_id)
        except:
            return Response({"error": "depends_on_id must be an integer"}, status=400)

        if task.id == depends_on_id:
            return Response({"error": "Task cannot depend on itself"}, status=400)

        if not Task.objects.filter(id=depends_on_id).exists():
            return Response({"error": "depends_on task not found"}, status=404)

        # cycle check
        has_cycle, path = detect_cycle_path(task.id, depends_on_id)
        if has_cycle:
            return Response(
                {
                    "error": "Circular dependency detected",
                    "path": path,
                },
                status=400,
            )

        dep, created = TaskDependency.objects.get_or_create(
            task=task, depends_on_id=depends_on_id
        )

        # recompute task status after adding dependency
        if task.status != Task.STATUS_COMPLETED:
            new_status = recompute_task_status(task)
            if new_status != task.status:
                task.status = new_status
                task.save(update_fields=["status", "updated_at"])

        cascade_status_updates(task.id)

        serializer = TaskDependencySerializer(dep)
        return Response(serializer.data, status=201)
