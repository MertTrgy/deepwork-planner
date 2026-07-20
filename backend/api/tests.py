"""
Tests for the AI layer additions: the daily insight endpoint (cached per
user/day), per-user rate limiting on /ai/chat/, and AIUsage token logging.

These run against the offline FakeProvider (no ANTHROPIC_API_KEY in the test
env), so they are hermetic — no network or credentials.
"""

from datetime import date

from django.contrib.auth.models import User
from django.core.cache import cache
from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from api.models import Task, DeepWorkSession, AIUsage


def auth(client, user):
    client.credentials(HTTP_AUTHORIZATION=f'Bearer {RefreshToken.for_user(user).access_token}')


def seed(user):
    today = date.today()
    Task.objects.create(user=user, title='Deep A', type='deep', status='done',
                        scheduled_date=today, duration_minutes=60)
    Task.objects.create(user=user, title='Deep B', type='deep', status='todo',
                        scheduled_date=today, duration_minutes=60)
    now = timezone.now()
    DeepWorkSession.objects.create(user=user, session_type='pomodoro',
                                   start_time=now, end_time=now, duration_minutes=25)


class AIInsightTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user('insighter', password='pw')
        seed(self.user)
        auth(self.client, self.user)

    def test_requires_auth(self):
        self.client.credentials()  # drop token
        res = self.client.get('/api/ai/insight/')
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_returns_insight_and_logs_usage(self):
        res = self.client.get('/api/ai/insight/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertTrue(res.data['insight'])
        self.assertFalse(res.data['cached'])
        self.assertEqual(res.data['date'], date.today().isoformat())

        rows = AIUsage.objects.filter(user=self.user, endpoint='insight')
        self.assertEqual(rows.count(), 1)
        self.assertGreater(rows.first().total_tokens, 0)

    def test_second_call_is_cached_and_not_regenerated(self):
        first  = self.client.get('/api/ai/insight/')
        second = self.client.get('/api/ai/insight/')
        self.assertFalse(first.data['cached'])
        self.assertTrue(second.data['cached'])
        self.assertEqual(first.data['insight'], second.data['insight'])
        # Cached hit must not re-run the agent → still exactly one usage row.
        self.assertEqual(AIUsage.objects.filter(user=self.user, endpoint='insight').count(), 1)

    def test_refresh_bypasses_cache(self):
        self.client.get('/api/ai/insight/')
        res = self.client.get('/api/ai/insight/', {'refresh': 1})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertFalse(res.data['cached'])
        self.assertEqual(AIUsage.objects.filter(user=self.user, endpoint='insight').count(), 2)

    def test_insight_isolated_per_user(self):
        other = User.objects.create_user('other', password='pw')
        seed(other)
        self.client.get('/api/ai/insight/')  # caches for self.user

        auth(self.client, other)
        res = self.client.get('/api/ai/insight/')
        self.assertFalse(res.data['cached'])  # other user has their own cache key


class AIChatUsageTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user('chatter', password='pw')
        seed(self.user)
        auth(self.client, self.user)

    def _consume(self, res):
        return b''.join(res.streaming_content).decode('utf-8')

    def test_chat_streams_and_logs_usage(self):
        res = self.client.post('/api/ai/chat/',
                               {'messages': [{'role': 'user', 'content': 'How was my focus today?'}]},
                               format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res['Content-Type'], 'text/event-stream')

        body = self._consume(res)
        self.assertIn('data: [DONE]', body)
        self.assertIn('"type": "tool_call"', body)
        # usage events are filtered out of the client-facing stream
        self.assertNotIn('"type": "usage"', body)

        rows = AIUsage.objects.filter(user=self.user, endpoint='chat')
        self.assertEqual(rows.count(), 1)
        self.assertGreater(rows.first().total_tokens, 0)

    def test_chat_requires_auth(self):
        self.client.credentials()
        res = self.client.post('/api/ai/chat/',
                               {'messages': [{'role': 'user', 'content': 'hi'}]}, format='json')
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_chat_rejects_empty_messages(self):
        res = self.client.post('/api/ai/chat/', {'messages': []}, format='json')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)


@override_settings(REST_FRAMEWORK={
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.IsAuthenticated',
    ),
    'DEFAULT_THROTTLE_RATES': {'ai_chat': '2/min'},
})
class AIChatThrottleTests(APITestCase):
    def setUp(self):
        cache.clear()  # throttle history lives in the cache
        self.user = User.objects.create_user('limited', password='pw')
        seed(self.user)
        auth(self.client, self.user)

    def _post(self):
        return self.client.post('/api/ai/chat/',
                                {'messages': [{'role': 'user', 'content': 'hi'}]}, format='json')

    def test_rate_limited_after_two(self):
        self.assertEqual(self._post().status_code, status.HTTP_200_OK)
        self.assertEqual(self._post().status_code, status.HTTP_200_OK)
        third = self._post()
        self.assertEqual(third.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
