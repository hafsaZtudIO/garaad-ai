import os, requests, json
from rest_framework.exceptions import APIException, ValidationError, Throttled
from rest_framework.throttling import UserRateThrottle


class Limit(UserRateThrottle):
    scope = "ai"


class Offline(APIException):
    status_code = 503


def ask(request, messages, language="en", structured=False, stream=False):
    if not Limit().allow_request(request, None):
        raise Throttled()
    if sum(len(m["content"]) for m in messages) > 24000:
        raise ValidationError("Shorten your input or start another chat.")
    system = (
        "You are GaraadAI, a university tutor. Adapt to the learner. Explain simply with examples and step-by-step code. Encourage independent thinking, practice and understanding. Correct respectfully. Admit uncertainty, never invent facts or citations and encourage verification. Start with the direct answer. Default to under 100 words unless the user requests more. Respond in "
        + ("Somali" if language == "so" else "English")
    )
    payload = dict(
        model=os.getenv("OLLAMA_MODEL", "qwen2.5:1.5b"),
        stream=stream,
        keep_alive="20m",
        options={"num_ctx": 8192, "num_predict": 384, "temperature": 0.3},
        messages=[dict(role="system", content=system), *messages],
    )
    if structured:
        payload["format"] = structured
        payload["options"] = {"temperature": 0.2, "num_ctx": 8192}
    try:
        r = requests.post(
            os.getenv("OLLAMA_BASE_URL", "http://localhost:11434").rstrip("/")
            + "/api/chat",
            json=payload,
            stream=stream,
            timeout=(5, float(os.getenv("OLLAMA_TIMEOUT", "120"))),
        )
        r.raise_for_status()
        if stream:
            return r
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


def study_schema(kind, count):
    """Constrain Ollama's output before the API validates it again."""
    string = {"type": "string", "minLength": 1}
    if kind == "boolean":
        fields = {"text": string, "truth": {"type": "boolean"}, "explanation": string}
    else:
        fields = {"term": string, "definition": string}
    item = {
        "type": "object",
        "properties": fields,
        "required": list(fields),
        "additionalProperties": False,
    }
    return {
        "type": "object",
        "properties": {
            "items": {
                "type": "array",
                "items": item,
                "minItems": count,
                "maxItems": count,
            }
        },
        "required": ["items"],
        "additionalProperties": False,
    }


def text_response(request, messages, language, save):
    """Send complete JSON lines as tokens arrive. Commit only a completed reply."""
    from django.http import StreamingHttpResponse
    from rest_framework.response import Response

    if request.data.get("stream") is not True:
        answer = ask(request, messages, language)
        save(answer)
        return Response({"result": answer})

    upstream = ask(request, messages, language, stream=True)

    def event(**data):
        return json.dumps(data) + "\n"

    def chunks():
        parts = []
        try:
            with upstream:
                for line in upstream.iter_lines(chunk_size=1):
                    if not line:
                        continue
                    packet = json.loads(line)
                    if "error" in packet:
                        break
                    text = packet.get("message", {}).get("content", "")
                    if text:
                        parts.append(text)
                        yield event(delta=text)
                    if packet.get("done"):
                        answer = "".join(parts).strip()
                        if not answer:
                            break
                        save(answer)
                        yield event(done=True)
                        return
        except (requests.RequestException, ValueError, TypeError, AttributeError):
            pass
        yield event(error="The local AI response was interrupted. Please try again.")

    return StreamingHttpResponse(
        chunks(),
        content_type="application/x-ndjson",
        headers={"Cache-Control": "no-store"},
    )
