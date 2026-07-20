from django.contrib import admin

from .models import (
    Task, DailyPlan, DeepWorkSession, HabitEntry, WeeklyReview, AIUsage,
)

admin.site.register(Task)
admin.site.register(DailyPlan)
admin.site.register(DeepWorkSession)
admin.site.register(HabitEntry)
admin.site.register(WeeklyReview)


@admin.register(AIUsage)
class AIUsageAdmin(admin.ModelAdmin):
    list_display  = ('user', 'endpoint', 'model', 'input_tokens', 'output_tokens', 'created_at')
    list_filter   = ('endpoint', 'model')
    search_fields = ('user__username',)
