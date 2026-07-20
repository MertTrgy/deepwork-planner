"""Token-usage logging for AI requests."""

from api.models import AIUsage


def log_usage(user, endpoint: str, usage: dict | None):
    """
    Persist one AIUsage row for a request that reached the model.

    ``usage`` is {input_tokens, output_tokens, model}. No-ops (returns None) when
    there is nothing to record, so a failed turn before any model call doesn't
    create an empty row. Never raises — logging must not break the response.
    """
    if not usage:
        return None
    input_tokens  = usage.get('input_tokens', 0) or 0
    output_tokens = usage.get('output_tokens', 0) or 0
    if input_tokens == 0 and output_tokens == 0:
        return None
    try:
        return AIUsage.objects.create(
            user=user,
            endpoint=endpoint,
            model=usage.get('model') or '',
            input_tokens=input_tokens,
            output_tokens=output_tokens,
        )
    except Exception:
        return None
