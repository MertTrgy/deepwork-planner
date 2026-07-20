"""Per-user throttles for the AI endpoints."""

from rest_framework.settings import api_settings
from rest_framework.throttling import UserRateThrottle


class AIChatThrottle(UserRateThrottle):
    """
    Rate-limit /api/ai/chat/ per user.

    The rate comes from DEFAULT_THROTTLE_RATES['ai_chat']. We read it from
    api_settings at call time (rather than the class-level THROTTLE_RATES cached
    at import) so override_settings in tests takes effect.
    """
    scope = 'ai_chat'

    def get_rate(self):
        try:
            return api_settings.DEFAULT_THROTTLE_RATES[self.scope]
        except (KeyError, AttributeError):
            return None
