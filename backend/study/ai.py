import os, requests, json
from rest_framework.exceptions import APIException, ValidationError, Throttled
from rest_framework.throttling import UserRateThrottle


class Limit(UserRateThrottle):
    scope = "ai"


class Offline(APIException):
    status_code = 503


def ask(request, messages, language="en", structured=False):
    if not Limit().allow_request(request, None):
        raise Throttled()
    if sum(len(m["content"]) for m in messages) > 24000:
        raise ValidationError("Shorten your input or start another chat.")
    system = (
        "You are GaraadAI, a university tutor. Adapt to the learner. Explain simply with examples and step-by-step code. Encourage independent thinking, practice and understanding. Correct respectfully. Admit uncertainty, never invent facts or citations and encourage verification. Respond in "
        + ("Somali" if language == "so" else "English")
    )
    payload = dict(
        model=os.getenv("OLLAMA_MODEL", "qwen2.5:1.5b"),
        stream=False,
        messages=[dict(role="system", content=system), *messages],
    )
    if structured:
        payload["format"] = "json"
    try:
        r = requests.post(
            os.getenv("OLLAMA_BASE_URL", "http://localhost:11434").rstrip("/")
            + "/api/chat",
            json=payload,
            timeout=float(os.getenv("OLLAMA_TIMEOUT", "120")),
        )
        r.raise_for_status()
        answer = r.json()["message"]["content"].strip()
        if not answer:
            raise ValueError()
        return json.loads(answer) if structured else answer
    except requests.Timeout:
        raise Offline("Ollama timed out. Try a shorter question.")
    except requests.RequestException:
        raise Offline(
            "Ollama unavailable. Run ollama serve and check OLLAMA_MODEL with ollama list."
        )
    except (ValueError, AttributeError, KeyError, TypeError):
        raise ValidationError("Invalid model response. Try again.")
