from django.shortcuts import render
from datetime import date, datetime, timedelta
from django.contrib.auth.models import User
from django.db.models import Sum, Count, Q, Avg
from rest_framework import generics, viewsets, permissions, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from .models import Task, DailyPlan, DeepWorkSession, HabitEntry, WeeklyReview
from .serializers import (
    RegisterSerializer, UserSerializer,
    TaskSerializer, DailyPlanSerializer,
    DeepWorkSessionSerializer, HabitEntrySerializer,
    WeeklyReviewSerializer,
)


# ── Auth ──────────────────────────────────────────────────────────────────────

class RegisterView(generics.CreateAPIView):
    queryset           = User.objects.all()
    serializer_class   = RegisterSerializer
    permission_classes = [permissions.AllowAny]


class MeView(generics.RetrieveAPIView):
    serializer_class   = UserSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user


# ── Tasks ─────────────────────────────────────────────────────────────────────

class TaskViewSet(viewsets.ModelViewSet):
    serializer_class   = TaskSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = Task.objects.filter(user=self.request.user)

        date_str  = self.request.query_params.get('date')
        task_type = self.request.query_params.get('type')
        task_status = self.request.query_params.get('status')

        if date_str:
            qs = qs.filter(scheduled_date=date_str)
        if task_type:
            qs = qs.filter(type=task_type)
        if task_status:
            qs = qs.filter(status=task_status)

        return qs

    def partial_update(self, request, *args, **kwargs):
        """
        Mark a task done automatically sets completed_at.
        """
        instance = self.get_object()
        if request.data.get('status') == Task.DONE and not instance.completed_at:
            request.data['completed_at'] = datetime.now().isoformat()
        return super().partial_update(request, *args, **kwargs)


# ── Daily plan ────────────────────────────────────────────────────────────────

class DailyPlanViewSet(viewsets.ModelViewSet):
    serializer_class   = DailyPlanSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return DailyPlan.objects.filter(user=self.request.user)


# ── Sessions ──────────────────────────────────────────────────────────────────

class DeepWorkSessionViewSet(viewsets.ModelViewSet):
    serializer_class   = DeepWorkSessionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs       = DeepWorkSession.objects.filter(user=self.request.user)
        date_str = self.request.query_params.get('date')
        if date_str:
            qs = qs.filter(start_time__date=date_str)
        return qs


# ── Habits ────────────────────────────────────────────────────────────────────

class HabitEntryViewSet(viewsets.ModelViewSet):
    serializer_class   = HabitEntrySerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs       = HabitEntry.objects.filter(user=self.request.user)
        date_str = self.request.query_params.get('date')
        if date_str:
            qs = qs.filter(date=date_str)
        return qs

    def create(self, request, *args, **kwargs):
        """
        Upsert: a habit entry is unique per (user, habit_name, date).
        If one already exists for today, update it instead of failing
        with a UNIQUE constraint error.
        """
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        instance, created = HabitEntry.objects.update_or_create(
            user=request.user,
            habit_name=data['habit_name'],
            date=data['date'],
            defaults={'completed': data.get('completed', False)},
        )
        out = self.get_serializer(instance)
        return Response(
            out.data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


# ── Weekly reviews ────────────────────────────────────────────────────────────

class WeeklyReviewViewSet(viewsets.ModelViewSet):
    serializer_class   = WeeklyReviewSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return WeeklyReview.objects.filter(user=self.request.user)


# ── Daily summary ─────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def daily_summary(request):
    """
    GET /api/summary/?date=2026-06-24

    Returns everything needed to render the full day view:
        - tasks for the day
        - completed sessions
        - focus score
        - habit entries
        - pomodoro count
    """
    date_str = request.query_params.get('date', str(date.today()))

    tasks = Task.objects.filter(user=request.user, scheduled_date=date_str)
    sessions = DeepWorkSession.objects.filter(
        user=request.user,
        start_time__date=date_str,
    )
    habits = HabitEntry.objects.filter(user=request.user, date=date_str)

    total_tasks = tasks.count()
    done_tasks  = tasks.filter(status=Task.DONE).count()
    deep_tasks  = tasks.filter(type=Task.DEEP).count()
    deep_done   = tasks.filter(type=Task.DEEP, status=Task.DONE).count()
    pomodoros   = sessions.filter(session_type='pomodoro', end_time__isnull=False).count()

    # Focus score
    completion_score = (done_tasks / total_tasks * 30) if total_tasks else 0
    deep_score       = (deep_done / deep_tasks * 50)   if deep_tasks  else 0
    pomo_score       = min(pomodoros * 5, 20)
    focus_score      = round(completion_score + deep_score + pomo_score, 1)

    # Deep work minutes today
    deep_minutes = sessions.filter(
        session_type__in=['pomodoro', 'deep'],
        end_time__isnull=False,
    ).aggregate(total=Sum('duration_minutes'))['total'] or 0

    return Response({
        'date':             date_str,
        'tasks':            TaskSerializer(tasks, many=True).data,
        'sessions':         DeepWorkSessionSerializer(sessions, many=True).data,
        'habits':           HabitEntrySerializer(habits, many=True).data,
        'focus_score':      focus_score,
        'total_tasks':      total_tasks,
        'done_tasks':       done_tasks,
        'deep_tasks':       deep_tasks,
        'deep_done':        deep_done,
        'pomodoros':        pomodoros,
        'deep_minutes':     deep_minutes,
        'deep_hours':       round(deep_minutes / 60, 1),
        'completion_rate':  round(done_tasks / total_tasks * 100, 1) if total_tasks else 0,
    })


# ── Weekly stats ──────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def weekly_stats(request):
    """
    GET /api/weekly-stats/?week_start=2026-06-17

    Returns aggregated stats for the week for the analytics page.
    """
    week_start_str = request.query_params.get('week_start')

    if week_start_str:
        week_start = datetime.strptime(week_start_str, '%Y-%m-%d').date()
    else:
        today      = date.today()
        week_start = today - timedelta(days=today.weekday())

    week_end = week_start + timedelta(days=6)

    days_data = []
    for i in range(7):
        day = week_start + timedelta(days=i)

        tasks    = Task.objects.filter(user=request.user, scheduled_date=day)
        sessions = DeepWorkSession.objects.filter(
            user=request.user,
            start_time__date=day,
            end_time__isnull=False,
        )

        total    = tasks.count()
        done     = tasks.filter(status=Task.DONE).count()
        deep     = tasks.filter(type=Task.DEEP).count()
        deep_done= tasks.filter(type=Task.DEEP, status=Task.DONE).count()
        pomos    = sessions.filter(session_type='pomodoro').count()

        completion_s = (done / total * 30)      if total else 0
        deep_s       = (deep_done / deep * 50)  if deep  else 0
        pomo_s       = min(pomos * 5, 20)
        score        = round(completion_s + deep_s + pomo_s, 1)

        deep_mins = sessions.filter(
            session_type__in=['pomodoro', 'deep']
        ).aggregate(t=Sum('duration_minutes'))['t'] or 0

        days_data.append({
            'date':             str(day),
            'weekday':          day.strftime('%a'),
            'focus_score':      score,
            'total_tasks':      total,
            'done_tasks':       done,
            'deep_hours':       round(deep_mins / 60, 1),
            'pomodoros':        pomos,
        })

    total_deep_mins = sum(d['deep_hours'] * 60 for d in days_data)
    avg_score       = round(sum(d['focus_score'] for d in days_data) / 7, 1)
    total_tasks     = sum(d['total_tasks'] for d in days_data)
    done_tasks      = sum(d['done_tasks'] for d in days_data)

    return Response({
        'week_start':       str(week_start),
        'week_end':         str(week_end),
        'days':             days_data,
        'avg_focus_score':  avg_score,
        'total_deep_hours': round(total_deep_mins / 60, 1),
        'total_tasks':      total_tasks,
        'done_tasks':       done_tasks,
        'completion_rate':  round(done_tasks / total_tasks * 100, 1) if total_tasks else 0,
    })
# Create your views here.
