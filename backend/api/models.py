from django.db import models
from django.contrib.auth.models import User


class Task(models.Model):
    """
    A single task in the planner.

    type determines the colour coding in the day view:
        deep     → indigo  — focused uninterrupted work
        shallow  → grey    — meetings, emails, quick tasks
        admin    → amber   — invoicing, planning, organisation
        personal → green   — exercise, reading, personal projects
    """
    DEEP     = 'deep'
    SHALLOW  = 'shallow'
    ADMIN    = 'admin'
    PERSONAL = 'personal'
    TYPE_CHOICES = [
        (DEEP,     'Deep Work'),
        (SHALLOW,  'Shallow Work'),
        (ADMIN,    'Admin'),
        (PERSONAL, 'Personal'),
    ]

    TODO        = 'todo'
    IN_PROGRESS = 'in_progress'
    DONE        = 'done'
    SKIPPED     = 'skipped'
    STATUS_CHOICES = [
        (TODO,        'To Do'),
        (IN_PROGRESS, 'In Progress'),
        (DONE,        'Done'),
        (SKIPPED,     'Skipped'),
    ]

    HIGH   = 'high'
    MEDIUM = 'medium'
    LOW    = 'low'
    PRIORITY_CHOICES = [
        (HIGH,   'High'),
        (MEDIUM, 'Medium'),
        (LOW,    'Low'),
    ]

    user             = models.ForeignKey(User, on_delete=models.CASCADE, related_name='tasks')
    title            = models.CharField(max_length=255)
    description      = models.TextField(blank=True)
    type             = models.CharField(max_length=10, choices=TYPE_CHOICES, default=SHALLOW)
    priority         = models.CharField(max_length=10, choices=PRIORITY_CHOICES, default=MEDIUM)
    status           = models.CharField(max_length=15, choices=STATUS_CHOICES, default=TODO)
    scheduled_date   = models.DateField()
    scheduled_hour   = models.IntegerField(null=True, blank=True)  # 0–23
    duration_minutes = models.IntegerField(default=60)
    completed_at     = models.DateTimeField(null=True, blank=True)
    created_at       = models.DateTimeField(auto_now_add=True)
    updated_at       = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['scheduled_date', 'scheduled_hour', 'priority']

    def __str__(self):
        return f'{self.user} — [{self.type}] {self.title} ({self.scheduled_date})'

    @property
    def is_done(self):
        return self.status == self.DONE


class DailyPlan(models.Model):
    """
    One record per user per day — stores the daily focus score and notes.
    Created automatically when the day view is first accessed.
    """
    user        = models.ForeignKey(User, on_delete=models.CASCADE, related_name='daily_plans')
    date        = models.DateField()
    notes       = models.TextField(blank=True)
    mood_start  = models.IntegerField(null=True, blank=True)  # 1–5
    mood_end    = models.IntegerField(null=True, blank=True)  # 1–5
    focus_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)

    class Meta:
        unique_together = ('user', 'date')
        ordering = ['-date']

    def __str__(self):
        return f'{self.user} — {self.date} (score: {self.focus_score})'

    def compute_focus_score(self):
        """
        Focus score formula (0–100):
            50% — deep work completion rate
            30% — overall task completion rate
            20% — Pomodoro sessions completed (capped)
        """
        tasks = Task.objects.filter(user=self.user, scheduled_date=self.date)
        total = tasks.count()
        if total == 0:
            return 0

        done        = tasks.filter(status=Task.DONE).count()
        deep_total  = tasks.filter(type=Task.DEEP).count()
        deep_done   = tasks.filter(type=Task.DEEP, status=Task.DONE).count()
        pomodoros   = DeepWorkSession.objects.filter(
            user=self.user,
            start_time__date=self.date,
            session_type='pomodoro',
            end_time__isnull=False,
        ).count()

        completion_score = (done / total) * 30 if total else 0
        deep_score       = (deep_done / deep_total) * 50 if deep_total else 0
        pomo_score       = min(pomodoros * 5, 20)

        return round(completion_score + deep_score + pomo_score, 2)


class DeepWorkSession(models.Model):
    """
    A logged focus session — Pomodoro or free-form deep work block.
    Created when the timer starts, completed when it ends.
    """
    POMODORO = 'pomodoro'
    DEEP     = 'deep'
    BREAK    = 'break'
    TYPE_CHOICES = [
        (POMODORO, 'Pomodoro (25 min)'),
        (DEEP,     'Deep Work (50 min)'),
        (BREAK,    'Break'),
    ]

    user             = models.ForeignKey(User, on_delete=models.CASCADE, related_name='sessions')
    task             = models.ForeignKey(
        Task, on_delete=models.SET_NULL,
        null=True, blank=True, related_name='sessions'
    )
    session_type     = models.CharField(max_length=10, choices=TYPE_CHOICES, default=POMODORO)
    start_time       = models.DateTimeField()
    end_time         = models.DateTimeField(null=True, blank=True)
    duration_minutes = models.IntegerField(default=25)
    interruptions    = models.IntegerField(default=0)
    notes            = models.TextField(blank=True)
    created_at       = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-start_time']

    def __str__(self):
        return f'{self.user} — {self.session_type} @ {self.start_time:%Y-%m-%d %H:%M}'

    @property
    def completed(self):
        return self.end_time is not None


class HabitEntry(models.Model):
    """
    Daily tracking for recurring habits.
    One row per user per habit per day.
    """
    user       = models.ForeignKey(User, on_delete=models.CASCADE, related_name='habit_entries')
    habit_name = models.CharField(max_length=100)
    date       = models.DateField()
    completed  = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('user', 'habit_name', 'date')
        ordering = ['date', 'habit_name']

    def __str__(self):
        status = '✓' if self.completed else '○'
        return f'{status} {self.user} — {self.habit_name} ({self.date})'


class WeeklyReview(models.Model):
    """
    One weekly review per user per week.
    Filled in by the user, optionally supplemented by AI.
    """
    user            = models.ForeignKey(User, on_delete=models.CASCADE, related_name='weekly_reviews')
    week_start      = models.DateField()   # always a Monday
    wins            = models.TextField(blank=True)
    blockers        = models.TextField(blank=True)
    next_week_goals = models.TextField(blank=True)
    focus_hours     = models.DecimalField(max_digits=6, decimal_places=2, default=0)
    completion_rate = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    ai_summary      = models.TextField(blank=True)
    created_at      = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('user', 'week_start')
        ordering = ['-week_start']

    def __str__(self):
        return f'{self.user} — week of {self.week_start}'


class AIUsage(models.Model):
    """
    One row per AI request that reached the model — used to track token spend
    per user. Written by the ai/chat and ai/insight endpoints.
    """
    CHAT    = 'chat'
    INSIGHT = 'insight'
    ENDPOINT_CHOICES = [(CHAT, 'Chat'), (INSIGHT, 'Insight')]

    user          = models.ForeignKey(User, on_delete=models.CASCADE, related_name='ai_usage')
    endpoint      = models.CharField(max_length=16, choices=ENDPOINT_CHOICES)
    model         = models.CharField(max_length=64, blank=True)
    input_tokens  = models.IntegerField(default=0)
    output_tokens = models.IntegerField(default=0)
    created_at    = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [models.Index(fields=['user', 'created_at'])]

    @property
    def total_tokens(self):
        return self.input_tokens + self.output_tokens

    def __str__(self):
        return f'{self.user} — {self.endpoint} ({self.total_tokens} tok)'

