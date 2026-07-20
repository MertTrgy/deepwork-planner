"""
api/ai/views.py — the AI endpoints.

POST /api/ai/chat/     (JWT-authenticated, per-user rate limited)
    Body: { "messages": [ {"role": "user", "content": "..."}, ... ] }
    Server-Sent Events stream. Each line is `data: <json>\\n\\n` (one agent
    event), ending with `data: [DONE]\\n\\n`.

GET  /api/ai/insight/   (JWT-authenticated)
    Runs the agent with a fixed internal prompt for one actionable observation
    from the last 7 days. Cached per user per day. `?refresh=1` bypasses cache.

Token usage for both is logged to the AIUsage model.
"""

import json

from django.core.cache import cache
from django.http import StreamingHttpResponse
from django.utils import timezone
from rest_framework.decorators import (
    api_view, permission_classes, renderer_classes, throttle_classes,
)
from rest_framework.permissions import IsAuthenticated
from rest_framework.renderers import BaseRenderer, JSONRenderer
from rest_framework.response import Response

from .agent import run_agent, run_agent_text
from .throttles import AIChatThrottle
from .usage import log_usage


class EventStreamRenderer(BaseRenderer):
    """
    Lets DRF content-negotiation accept `Accept: text/event-stream` (what
    EventSource / SSE clients send). The success path returns a
    StreamingHttpResponse directly and bypasses this; it is only used to
    serialise the occasional error Response, which it emits as JSON bytes.
    """
    media_type = 'text/event-stream'
    format = 'sse'
    charset = None

    def render(self, data, accepted_media_type=None, renderer_context=None):
        return json.dumps(data).encode('utf-8')


# The fixed internal prompt for the daily insight card.
INSIGHT_PROMPT = (
    "Give me exactly one actionable observation drawn from the last 7 days of my "
    "focus sessions, habits, and task completion. Reference specific real numbers "
    "from that period and suggest one concrete change. Keep it to two sentences."
)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
@throttle_classes([AIChatThrottle])
@renderer_classes([JSONRenderer, EventStreamRenderer])
def ai_chat(request):
    """
    Stream a coaching reply as SSE.

    The client sends the full message history it wants the model to see. We
    authenticate via JWT (DRF default), scope every tool call to request.user,
    stream agent events back as they are produced, and log token usage once the
    stream finishes.
    """
    messages = request.data.get('messages')
    if not isinstance(messages, list) or not messages:
        return Response({'error': 'messages must be a non-empty list'}, status=400)

    user = request.user

    def event_stream():
        usage = {'input_tokens': 0, 'output_tokens': 0, 'model': None}
        try:
            for event in run_agent(user, messages):
                if event.get('type') == 'usage':
                    usage['input_tokens'] += event.get('input_tokens', 0) or 0
                    usage['output_tokens'] += event.get('output_tokens', 0) or 0
                    usage['model'] = event.get('model') or usage['model']
                    continue  # keep token counts server-side
                yield f"data: {json.dumps(event)}\n\n"
        except Exception as e:  # pragma: no cover - defensive catch-all
            yield f"data: {json.dumps({'type': 'error', 'message': str(e)})}\n\n"
        finally:
            log_usage(user, 'chat', usage)
            yield "data: [DONE]\n\n"

    response = StreamingHttpResponse(event_stream(), content_type='text/event-stream')
    response['Cache-Control'] = 'no-cache'
    response['X-Accel-Buffering'] = 'no'   # disable proxy buffering (nginx)
    return response


def _seconds_until_midnight() -> int:
    """Seconds from now until the next local midnight (so the cache is per-day)."""
    now = timezone.localtime()
    tomorrow = (now + timezone.timedelta(days=1)).replace(
        hour=0, minute=0, second=0, microsecond=0,
    )
    return max(60, int((tomorrow - now).total_seconds()))


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def ai_insight(request):
    """
    Return one actionable observation from the last 7 days, cached per user/day.

    Response: { "insight": str, "date": "YYYY-MM-DD", "generated_at": iso,
                "cached": bool }
    """
    user  = request.user
    today = timezone.localdate()
    cache_key = f'ai_insight:{user.id}:{today.isoformat()}'

    force = str(request.query_params.get('refresh', '')).lower() in ('1', 'true', 'yes')
    if not force:
        cached = cache.get(cache_key)
        if cached:
            return Response({**cached, 'cached': True})

    result = run_agent_text(user, [{'role': 'user', 'content': INSIGHT_PROMPT}])

    if not result['text']:
        return Response(
            {'error': result['error'] or 'Could not generate an insight right now.'},
            status=503,
        )

    payload = {
        'insight': result['text'],
        'date': today.isoformat(),
        'generated_at': timezone.now().isoformat(),
    }
    cache.set(cache_key, payload, timeout=_seconds_until_midnight())
    log_usage(user, 'insight', result['usage'])

    return Response({**payload, 'cached': False})
