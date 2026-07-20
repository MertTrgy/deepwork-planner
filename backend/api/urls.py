from django.urls import path, include
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from .views import (
    RegisterView, MeView,
    TaskViewSet, DailyPlanViewSet,
    DeepWorkSessionViewSet, HabitEntryViewSet,
    WeeklyReviewViewSet,
    daily_summary, weekly_stats,
)
from .ai.views import ai_chat, ai_insight

router = DefaultRouter()
router.register(r'tasks',    TaskViewSet,            basename='task')
router.register(r'plans',    DailyPlanViewSet,       basename='plan')
router.register(r'sessions', DeepWorkSessionViewSet, basename='session')
router.register(r'habits',   HabitEntryViewSet,      basename='habit')
router.register(r'reviews',  WeeklyReviewViewSet,    basename='review')

urlpatterns = [
    path('auth/register/', RegisterView.as_view(),        name='register'),
    path('auth/login/',    TokenObtainPairView.as_view(), name='login'),
    path('auth/refresh/',  TokenRefreshView.as_view(),    name='refresh'),
    path('auth/me/',       MeView.as_view(),              name='me'),

    path('summary/',      daily_summary, name='daily_summary'),
    path('weekly-stats/', weekly_stats,  name='weekly_stats'),

    path('ai/chat/',      ai_chat,       name='ai_chat'),
    path('ai/insight/',   ai_insight,    name='ai_insight'),

    path('', include(router.urls)),
]