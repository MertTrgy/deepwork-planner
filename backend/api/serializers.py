from django.contrib.auth.models import User
from rest_framework import serializers
from .models import Task, DailyPlan, DeepWorkSession, HabitEntry, WeeklyReview


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model  = User
        fields = ('id', 'username', 'email', 'password')

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model  = User
        fields = ('id', 'username', 'email')


class TaskSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Task
        fields = (
            'id', 'title', 'description', 'type', 'priority', 'status',
            'scheduled_date', 'scheduled_hour', 'duration_minutes',
            'completed_at', 'created_at', 'updated_at',
        )
        read_only_fields = ('created_at', 'updated_at')

    def create(self, validated_data):
        validated_data['user'] = self.context['request'].user
        return super().create(validated_data)


class DailyPlanSerializer(serializers.ModelSerializer):
    class Meta:
        model  = DailyPlan
        fields = ('id', 'date', 'notes', 'mood_start', 'mood_end', 'focus_score')
        read_only_fields = ('focus_score',)

    def create(self, validated_data):
        validated_data['user'] = self.context['request'].user
        return super().create(validated_data)


class DeepWorkSessionSerializer(serializers.ModelSerializer):
    class Meta:
        model  = DeepWorkSession
        fields = (
            'id', 'task', 'session_type', 'start_time', 'end_time',
            'duration_minutes', 'interruptions', 'notes', 'created_at',
        )
        read_only_fields = ('created_at',)

    def create(self, validated_data):
        validated_data['user'] = self.context['request'].user
        return super().create(validated_data)


class HabitEntrySerializer(serializers.ModelSerializer):
    class Meta:
        model  = HabitEntry
        fields = ('id', 'habit_name', 'date', 'completed', 'created_at')
        read_only_fields = ('created_at',)

    def create(self, validated_data):
        validated_data['user'] = self.context['request'].user
        return super().create(validated_data)


class WeeklyReviewSerializer(serializers.ModelSerializer):
    class Meta:
        model  = WeeklyReview
        fields = (
            'id', 'week_start', 'wins', 'blockers', 'next_week_goals',
            'focus_hours', 'completion_rate', 'ai_summary', 'created_at',
        )
        read_only_fields = ('created_at',)

    def create(self, validated_data):
        validated_data['user'] = self.context['request'].user
        return super().create(validated_data)