#!/usr/bin/env python3
"""
Generate lesson slide HTML files with Gemini using prompt.md, then update the selected stage index.json.

Run from the project root:
    python generate_slides_ar.py --stage-dir "رياضيات/الفصل الدراسي الاول/متوسط/الصف ثاني متوسط"

Each lesson is one independent request. If a model is overloaded or out of daily
quota, the next model in the list is tried (see --fallback-models). Finished
lessons are skipped on the next run.

Requirements:
    pip install -U "google-genai>=2.34.0"

Notes:
    Each HTTP request has a configurable timeout (default: 600 seconds).
    SDK-internal retries are disabled; visible retries are handled by this script.

The Gemini API key is requested interactively at runtime and is not saved.
"""

from __future__ import annotations

import argparse
import getpass
import json
import os
import random
import re
import sys
import time
import tempfile
import threading
import queue
from pathlib import Path
from typing import Any

from google import genai
from google.genai import types


DEFAULT_MODEL = "gemini-helium" #"gemini-4-hydrogen"
DEFAULT_FALLBACK_MODELS = "gemini-helium"#,gemini-3.8-flash"
DEFAULT_MAX_RETRIES = 2  # Per model. Kept low to protect the daily quota.
MAX_OUTPUT_TOKENS = 70000
DEFAULT_RETRY_BASE_SECONDS = 30
DEFAULT_REQUEST_TIMEOUT_SECONDS = 180
RETRYABLE_STATUS_CODES = {408, 429, 500, 502, 503, 504, 529}


def get_status_code(exc: Exception) -> int | None:
    """Extract an HTTP/API status code from common google-genai exceptions."""
    for candidate in (getattr(exc, "status_code", None), getattr(exc, "code", None)):
        try:
            if candidate is not None:
                return int(candidate)
        except (TypeError, ValueError):
            pass

    match = re.search(r"\b(408|429|500|502|503|504|529)\b", str(exc))
    return int(match.group(1)) if match else None


def is_retryable_api_error(exc: Exception) -> bool:
    """Recognize transient HTTP failures and client-side timeout exceptions."""
    if get_status_code(exc) in RETRYABLE_STATUS_CODES:
        return True

    class_name = type(exc).__name__.lower()
    message = str(exc).lower()
    timeout_markers = (
        "timeout", "timed out", "deadline exceeded", "readtimeouterror",
        "connecttimeouterror", "timeoutexception", "connecterror",
        "remoteprotocolerror", "server disconnected",
    )
    return any(marker in class_name or marker in message for marker in timeout_markers)


def is_daily_quota_error(exc: Exception) -> bool:
    """A per-day quota will not recover by retrying a few seconds later."""
    message = str(exc).lower()
    return get_status_code(exc) == 429 and ("perday" in message or "per day" in message)


def server_retry_delay(exc: Exception) -> float:
    """Read the wait time Google suggests in a 429 response, if any."""
    match = re.search(r"retryDelay\W+(\d+(?:\.\d+)?)s", str(exc))
    return float(match.group(1)) if match else 0.0


class AllModelsFailed(RuntimeError):
    pass


def call_with_retries(
    operation: Any,
    *,
    label: str,
    max_retries: int,
    base_delay: float,
) -> Any:
    """Run a request with visible per-attempt timing and controlled retries."""
    total_attempts = max_retries + 1
    for attempt in range(total_attempts):
        attempt_started = time.monotonic()
        print(f"    {label}: attempt {attempt + 1}/{total_attempts} started.", flush=True)
        try:
            result = operation()
            elapsed = time.monotonic() - attempt_started
            print(f"    {label}: attempt {attempt + 1} succeeded in {elapsed:.1f}s.", flush=True)
            return result
        except Exception as exc:
            elapsed = time.monotonic() - attempt_started
            retryable = is_retryable_api_error(exc) and not is_daily_quota_error(exc)
            if not retryable or attempt >= max_retries:
                print(
                    f"    {label}: attempt {attempt + 1} failed after {elapsed:.1f}s "
                    f"({type(exc).__name__}); no further retry.",
                    flush=True,
                )
                raise

            delay = min(base_delay * (2 ** attempt), 120) + random.uniform(0, 3)
            delay = max(delay, min(server_retry_delay(exc), 120))
            status = get_status_code(exc)
            reason = f"HTTP {status}" if status is not None else type(exc).__name__
            print(
                f"    {label}: attempt {attempt + 1} failed after {elapsed:.1f}s "
                f"({reason}); retry {attempt + 1}/{max_retries} in {delay:.0f}s...",
                flush=True,
            )
            time.sleep(delay)

    raise RuntimeError("Retry loop ended unexpectedly.")


def run_with_heartbeat(label: str, operation: Any, interval: int = 10) -> Any:
    """Run a blocking operation while periodically showing elapsed-time status."""
    result_queue: queue.Queue[tuple[bool, Any]] = queue.Queue(maxsize=1)
    started = time.monotonic()

    def worker() -> None:
        try:
            result_queue.put((True, operation()))
        except BaseException as exc:
            result_queue.put((False, exc))

    print(f"  {label}", flush=True)
    thread = threading.Thread(target=worker, daemon=True)
    thread.start()

    while thread.is_alive():
        thread.join(timeout=interval)
        if thread.is_alive():
            elapsed = int(time.monotonic() - started)
            minutes, seconds = divmod(elapsed, 60)
            print(
                f"    Still working... elapsed {minutes:02d}:{seconds:02d}",
                flush=True,
            )

    ok, value = result_queue.get()
    if not ok:
        raise value

    elapsed = int(time.monotonic() - started)
    minutes, seconds = divmod(elapsed, 60)
    print(f"  Completed in {minutes:02d}:{seconds:02d}.", flush=True)
    return value


def describe_api_error(exc: Exception) -> str:
    """Add useful hints for common API, network, quota, and server failures."""
    message = str(exc)
    lowered = message.lower()
    details = [f"{type(exc).__name__}: {message}"]

    status = getattr(exc, "status_code", None) or getattr(exc, "code", None)
    if status:
        details.append(f"HTTP/status code: {status}")

    if "429" in lowered or "resource_exhausted" in lowered or "rate limit" in lowered:
        details.append(
            "Likely rate limit or quota reached. Check AI Studio usage/limits, "
            "then wait before retrying."
        )
    elif any(token in lowered for token in ("503", "502", "500", "unavailable", "internal")):
        details.append(
            "Gemini may be temporarily unavailable. Wait and retry; check service status."
        )
    elif any(token in lowered for token in ("timeout", "timed out", "connection", "network")):
        details.append(
            "Network/timeout issue. Check the connection and retry."
        )
    elif "401" in lowered or "403" in lowered or "api key" in lowered or "permission" in lowered:
        details.append(
            "Check that the API key is valid and the Gemini API is enabled for its project."
        )

    retry_after = getattr(exc, "retry_after", None)
    if retry_after:
        details.append(f"Retry-After: {retry_after}")

    return "\n    ".join(details)


def generate_with_fallback(
    client: Any,
    *,
    models: list[str],
    exhausted: set[str],
    contents: list[Any],
    config: Any,
    max_retries: int,
    base_delay: float,
) -> Any:
    """Try each model in order, skipping those that are out of daily quota."""
    errors: list[str] = []
    for model in models:
        if model in exhausted:
            continue
        print(f"    Using model: {model}", flush=True)
        try:
            return call_with_retries(
                lambda: client.models.generate_content(
                    model=model, contents=contents, config=config
                ),
                label="Generation request",
                max_retries=max_retries,
                base_delay=base_delay,
            )
        except Exception as exc:
            status = get_status_code(exc)
            if is_daily_quota_error(exc) or status == 404:
                exhausted.add(model)
                reason = "daily quota used up" if status == 429 else "model not found"
            elif is_retryable_api_error(exc):
                reason = f"still failing ({status or type(exc).__name__})"
            else:
                raise  # Bad key, bad request, etc.: another model will not help.
            print(f"    {model}: {reason}.", flush=True)
            errors.append(f"{model}: {reason}")

    raise AllModelsFailed(
        "No model could complete the request. "
        + ("; ".join(errors) or "All models are out of daily quota.")
    )


def read_index(path: Path) -> dict[str, Any]:
    raw = path.read_text(encoding="utf-8")
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        # Tolerate trailing commas in existing index files.
        cleaned = re.sub(r",\s*([}\]])", r"\1", raw)
        data = json.loads(cleaned)

    if not isinstance(data, dict) or not isinstance(data.get("chapters"), list):
        raise ValueError(f"Unexpected index structure: {path}")
    return data


def write_index(path: Path, data: dict[str, Any]) -> None:
    temp = path.with_suffix(path.suffix + ".tmp")
    temp.write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    temp.replace(path)


def optional_reference_context(project_root: Path) -> str:
    parts: list[str] = []

    candidates = [
        ("design-system.css", project_root / "design-system.css"),
        ("player.html", project_root / "player.html"),
        ("slide-template.html", project_root / "AGENT" / "templates" / "slide-template.html"),
    ]

    for label, path in candidates:
        if path.is_file():
            content = path.read_text(encoding="utf-8")
            parts.append(f"\n\n===== REFERENCE FILE: {label} =====\n{content}")
        elif label in ("design-system.css", "player.html"):
            print(f"Warning: optional reference file not found: {path}", file=sys.stderr)

    return "\n".join(parts)


def load_system_instruction(prompt_path: Path, reference_context: str) -> str:
    prompt = prompt_path.read_text(encoding="utf-8").strip()
    if not prompt:
        raise ValueError(f"Prompt file is empty: {prompt_path}")

    if reference_context:
        prompt += "\n\nالملفات المرجعية المرفقة:\n" + reference_context
    return prompt


def extract_json(text: str) -> dict[str, Any]:
    cleaned = text.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned)

    decoder = json.JSONDecoder()
    start = cleaned.find("{")
    while start >= 0:
        try:
            value, _ = decoder.raw_decode(cleaned[start:])
            if isinstance(value, dict):
                return value
        except json.JSONDecodeError:
            pass
        start = cleaned.find("{", start + 1)

    raise ValueError("Gemini response did not contain a valid JSON object.")


def repair_escapes(text: str) -> str:
    """Double backslashes that are not valid JSON escapes (common in math)."""
    return re.sub(
        r'(\\\\)|\\(?!["/bfnrtu])',
        lambda m: m.group(1) or "\\\\",
        text,
    )


def parse_reply(text: str) -> tuple[list[Any], bool]:
    """Return (slides, complete). A broken reply yields the slides before the break."""
    cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", text.strip(), flags=re.IGNORECASE)
    for candidate in (cleaned, repair_escapes(cleaned)):
        try:
            value = json.loads(candidate, strict=False)
        except json.JSONDecodeError:
            continue
        if isinstance(value, dict):
            value = value.get("slides")
        if isinstance(value, list):
            return value, True
    return salvage_slides(repair_escapes(cleaned)), False


def salvage_slides(text: str) -> list[dict[str, Any]]:
    """Recover the complete slide objects from a cut-off JSON response."""
    match = re.search(r'"slides"\s*:\s*\[', text)
    if not match:
        return []
    decoder = json.JSONDecoder(strict=False)
    position = match.end()
    found: list[dict[str, Any]] = []
    while True:
        start = text.find("{", position)
        if start < 0 or text[position:start].strip(" \r\n\t,"):
            return found
        try:
            slide, position = decoder.raw_decode(text, start)
        except json.JSONDecodeError:
            return found
        found.append(slide)


def continuation_text(request_text: str, done: list[dict[str, Any]]) -> str:
    names = json.dumps([slide.get("filename") for slide in done], ensure_ascii=False)
    return (
        request_text
        + "\n\nتم إنشاء الشرائح التالية مسبقاً: " + names
        + "\nأعد الشرائح المتبقية فقط، بنفس صيغة JSON ونفس التصميم وتسلسل أسماء الملفات. "
        + "إذا لم تتبق شرائح فأعد قائمة slides فارغة."
        + "\nآخر شريحة للرجوع إليها:\n" + str(done[-1].get("html", ""))
    )


def safe_html_filename(value: Any) -> str:
    if not isinstance(value, str):
        raise ValueError("A slide filename is not a string.")
    name = value.strip()
    if not name.lower().endswith(".html"):
        raise ValueError(f"Slide filename must end in .html: {name!r}")
    if Path(name).name != name or name in ("", ".", ".."):
        raise ValueError(f"Unsafe slide filename: {name!r}")
    if "/" in name or "\\" in name:
        raise ValueError(f"Slide filename cannot contain a path: {name!r}")
    return name


def all_indexed_slides_exist(stage_dir: Path, item: dict[str, Any]) -> bool:
    filenames = item.get("slides")
    folder = item.get("folder")
    if not isinstance(filenames, list) or not filenames or not isinstance(folder, str):
        return False
    lesson_dir = stage_dir / folder
    return all((lesson_dir / str(name)).is_file() for name in filenames)


def build_lesson_request(
    item: dict[str, Any],
    chapter_title: str,
) -> str:
    metadata = {
        "chapter": chapter_title,
        "lesson_id": item.get("id", ""),
        "lesson_title": item.get("title", ""),
        "type": item.get("type", ""),
        "pages": item.get("pages", ""),
        "source_pdf": item.get("source", ""),
    }

    return (
        "أنشئ شرائح هذا الدرس اعتماداً على ملف PDF المرفق، "
        "مع الالتزام الكامل بالتعليمات الموجودة في prompt.md.\n\n"
        "بيانات الدرس:\n"
        + json.dumps(metadata, ensure_ascii=False, indent=2)
    )


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Generate lesson slide HTML files using Gemini."
    )
    parser.add_argument(
        "--stage-dir",
        required=True,
        help="Path to the stage directory containing index.json and lesson PDFs.",
    )
    parser.add_argument(
        "--prompt-file",
        default="prompt.md",
        help="Path to the complete Arabic Gemini prompt (default: prompt.md).",
    )
    parser.add_argument(
        "--chapter",
        help="Process only the chapter whose title contains this text.",
    )
    parser.add_argument(
        "--lesson",
        help="Process only the lesson whose id or title contains this text.",
    )
    parser.add_argument(
        "--limit",
        type=int,
        help="Maximum number of lessons to process in this run.",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Overwrite existing HTML files and regenerate indexed lessons.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="List the lessons and PDFs that would be processed; do not call Gemini.",
    )
    parser.add_argument(
        "--model",
        default=DEFAULT_MODEL,
        help=f"Gemini model ID (default: {DEFAULT_MODEL}).",
    )
    parser.add_argument(
        "--fallback-models",
        default=DEFAULT_FALLBACK_MODELS,
        help=(
            "Comma-separated models to try if --model fails; use \"\" to disable "
            f"(default: {DEFAULT_FALLBACK_MODELS})."
        ),
    )
    parser.add_argument(
        "--thinking-level",
        default="medium",
        choices=["low", "medium", "high"],
        help="Lower levels leave more of the output limit for slides (default: medium).",
    )
    parser.add_argument(
        "--max-parts",
        type=int,
        default=4,
        help="Maximum requests used to complete one long lesson (default: 4).",
    )
    parser.add_argument(
        "--max-retries",
        type=int,
        default=DEFAULT_MAX_RETRIES,
        help=f"Retries for transient HTTP errors and timeouts (default: {DEFAULT_MAX_RETRIES}).",
    )
    parser.add_argument(
        "--retry-base-seconds",
        type=float,
        default=DEFAULT_RETRY_BASE_SECONDS,
        help=f"Initial retry delay in seconds (default: {DEFAULT_RETRY_BASE_SECONDS}).",
    )
    parser.add_argument(
        "--request-timeout-seconds",
        type=int,
        default=DEFAULT_REQUEST_TIMEOUT_SECONDS,
        help=(
            "HTTP timeout for each Gemini API request in seconds "
            f"(default: {DEFAULT_REQUEST_TIMEOUT_SECONDS})."
        ),
    )
    args = parser.parse_args()
    if args.max_retries < 0:
        parser.error("--max-retries must be zero or greater")
    if args.retry_base_seconds < 0:
        parser.error("--retry-base-seconds must be zero or greater")
    if args.request_timeout_seconds <= 0:
        parser.error("--request-timeout-seconds must be greater than zero")

    project_root = Path.cwd()
    stage_dir = Path(args.stage_dir).expanduser().resolve()
    index_path = stage_dir / "index.json"
    prompt_path = Path(args.prompt_file).expanduser()
    if not prompt_path.is_absolute():
        prompt_path = project_root / prompt_path

    if not index_path.is_file():
        print(f"Error: index.json not found: {index_path}", file=sys.stderr)
        return 2
    if not prompt_path.is_file():
        print(f"Error: prompt file not found: {prompt_path}", file=sys.stderr)
        return 2

    data = read_index(index_path)
    reference_context = optional_reference_context(project_root)
    system_instruction = load_system_instruction(prompt_path, reference_context)

    tasks: list[tuple[str, dict[str, Any]]] = []
    for chapter in data["chapters"]:
        chapter_title = str(chapter.get("title", "Untitled chapter"))
        if args.chapter and args.chapter not in chapter_title:
            continue

        for item in chapter.get("items", []):
            label = f"{item.get('id', '')} {item.get('title', '')}"
            if args.lesson and args.lesson not in label:
                continue
            if not args.force and all_indexed_slides_exist(stage_dir, item):
                continue
            tasks.append((chapter_title, item))

    if args.limit:
        tasks = tasks[: args.limit]

    print(f"Stage: {stage_dir}", flush=True)
    print(f"Index: {index_path}", flush=True)
    print(f"Lessons to process: {len(tasks)}", flush=True)

    if args.dry_run:
        for chapter_title, item in tasks:
            print(
                f"- {chapter_title} | {item.get('id', item.get('title', '?'))} "
                f"| {item.get('source', '(no PDF)')}"
            )
        return 0

    # Prefer an explicitly supplied environment variable for automated runs.
    # Otherwise ask interactively without echoing the secret to the terminal.
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        try:
            api_key = getpass.getpass("Enter your Gemini API key (input hidden): ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\nNo API key supplied. Exiting.", file=sys.stderr)
            return 2

    if not api_key:
        print("Error: no Gemini API key supplied.", file=sys.stderr)
        return 2

    print("\nConnecting to Gemini...", flush=True)
    # google-genai otherwise retries transient errors internally (four retries by
    # default). Disable those retries so the visible retry wrapper below is the
    # only retry mechanism. HttpOptions.timeout is expressed in milliseconds.
    client = genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(
            timeout=args.request_timeout_seconds * 1000,
            retry_options=types.HttpRetryOptions(attempts=1),
        ),
    )
    print(
        f"HTTP request timeout: {args.request_timeout_seconds}s per request; "
        f"custom retries: {args.max_retries}.",
        flush=True,
    )
    models = list(dict.fromkeys(
        name.strip()
        for name in [args.model, *args.fallback_models.split(",")]
        if name.strip()
    ))
    print(f"Models (in order): {', '.join(models)}", flush=True)
    config = types.GenerateContentConfig(
        system_instruction=system_instruction,
        max_output_tokens=MAX_OUTPUT_TOKENS,
        response_mime_type="application/json",
        thinking_config=types.ThinkingConfig(thinking_level=args.thinking_level),
    )
    active_chapter: str | None = None
    exhausted: set[str] = set()
    uploads: list[str] = []
    completed = 0

    def cleanup_uploads() -> None:
        for file_name in uploads:
            try:
                client.files.delete(name=file_name)
            except Exception:
                pass
        uploads.clear()

    try:
        for chapter_title, item in tasks:
            if chapter_title != active_chapter:
                print(f"\n=== {chapter_title} ===", flush=True)
                active_chapter = chapter_title

            print(
                f"\nLesson: {item.get('title', item.get('id', '?'))}",
                flush=True,
            )
            phase = "checking lesson files"
            try:
                source_name = item.get("source")
                folder_name = item.get("folder")
                if not isinstance(source_name, str) or not isinstance(folder_name, str):
                    print("  Skip: missing PDF source or output folder.")
                    continue
                if (
                    not folder_name.strip()
                    or Path(folder_name).name != folder_name
                    or folder_name in (".", "..")
                    or "/" in folder_name
                    or "\\" in folder_name
                ):
                    raise ValueError(f"Unsafe lesson folder name: {folder_name!r}")

                source_path = stage_dir / source_name
                if not source_path.is_file():
                    print(f"  PDF not found: {source_path}")
                    continue

                # The upload protocol places the local filename in an HTTP header
                # that may require ASCII. Use an ASCII-only temporary symlink name;
                # the original PDF and its folder remain unchanged.
                phase = "uploading PDF"
                print(f"  PDF: {source_path.name}", flush=True)
                with tempfile.TemporaryDirectory(prefix="gemini_pdf_") as temp_dir:
                    upload_path = Path(temp_dir) / "lesson_source.pdf"
                    upload_path.symlink_to(source_path.resolve())
                    uploaded = run_with_heartbeat(
                        "Uploading PDF to Gemini...",
                        lambda: call_with_retries(
                            lambda: client.files.upload(file=str(upload_path)),
                            label="PDF upload",
                            max_retries=args.max_retries,
                            base_delay=args.retry_base_seconds,
                        ),
                    )

                uploads.append(uploaded.name)
                print("  PDF uploaded successfully.", flush=True)

                phase = "preparing Gemini request"
                pdf_part = types.Part.from_uri(
                    file_uri=uploaded.uri,
                    mime_type=uploaded.mime_type or "application/pdf",
                )
                request_text = build_lesson_request(item, chapter_title)
                phase = "generating slides / receiving Gemini response"
                print("  Sending lesson and PDF to Gemini...", flush=True)

                # Slides from a cut-off reply are kept here, so no quota is wasted.
                partial_path = stage_dir / f".partial_{folder_name}.json"
                if args.force:
                    partial_path.unlink(missing_ok=True)
                slides: list[dict[str, Any]] = []
                if partial_path.is_file():
                    slides = json.loads(partial_path.read_text(encoding="utf-8"))
                    print(f"  Resuming with {len(slides)} slides already received.", flush=True)

                for part in range(1, args.max_parts + 1):
                    phase = "generating slides / receiving Gemini response"
                    text = continuation_text(request_text, slides) if slides else request_text
                    response = run_with_heartbeat(
                        f"Gemini is generating the slides (part {part})...",
                        lambda: generate_with_fallback(
                            client,
                            models=models,
                            exhausted=exhausted,
                            contents=[pdf_part, text],
                            config=config,
                            max_retries=args.max_retries,
                            base_delay=args.retry_base_seconds,
                        ),
                    )
                    phase = "parsing Gemini response"
                    response_text = response.text or ""
                    finish = str(response.candidates[0].finish_reason) if response.candidates else ""
                    truncated = "MAX_TOKENS" in finish
                    usage = getattr(response, "usage_metadata", None)
                    if usage:
                        print(
                            f"  Tokens: thinking {usage.thoughts_token_count or 0}, "
                            f"answer {usage.candidates_token_count or 0}.",
                            flush=True,
                        )

                    received, complete = parse_reply(response_text)
                    complete = complete and not truncated
                    if not complete:
                        debug_path = stage_dir / f".failed_{folder_name}.txt"
                        debug_path.write_text(response_text, encoding="utf-8")
                        print(
                            f"  Reply incomplete ({'cut off' if truncated else 'invalid JSON'}); "
                            f"raw reply saved to {debug_path.name}",
                            flush=True,
                        )

                    names = {slide.get("filename") for slide in slides}
                    new = [
                        slide for slide in received
                        if isinstance(slide, dict) and slide.get("filename") not in names
                    ]
                    slides.extend(new)
                    if complete:
                        break
                    if not new:
                        raise ValueError(
                            "No complete new slide in the reply; rerun to try again."
                        )
                    partial_path.write_text(
                        json.dumps(slides, ensure_ascii=False), encoding="utf-8"
                    )
                    print(f"  Kept {len(slides)} complete slides; requesting the rest.", flush=True)
                else:
                    raise ValueError("Lesson still unfinished; rerun to continue it.")

                cleanup_uploads()
                if not slides:
                    raise ValueError("Gemini returned no slides.")

                phase = "saving HTML slide files"
                print(f"  Received {len(slides)} slide records.", flush=True)
                lesson_dir = stage_dir / folder_name
                if not lesson_dir.exists():
                    print(f"  Creating lesson folder: {folder_name}", flush=True)
                lesson_dir.mkdir(parents=True, exist_ok=True)
                checked: dict[str, str] = {}
                for slide in slides:
                    if not isinstance(slide, dict):
                        raise ValueError("Each slide must be a JSON object.")
                    filename = safe_html_filename(slide.get("filename"))
                    html = slide.get("html")
                    if not isinstance(html, str) or "<html" not in html.lower():
                        raise ValueError(f"Invalid HTML for {filename}")
                    if filename in checked:
                        raise ValueError(f"Duplicate slide filename: {filename}")
                    checked[filename] = html

                saved: list[str] = []
                for filename, html in checked.items():
                    target = lesson_dir / filename
                    if target.exists() and not args.force:
                        print(f"  Keeping existing file: {filename}", flush=True)
                    else:
                        target.write_text(html.strip() + "\n", encoding="utf-8")
                        print(f"  Saved: {filename}", flush=True)
                    saved.append(filename)

                if not saved:
                    raise ValueError("No HTML slides were saved.")

                phase = "updating index.json"
                item["slides"] = saved
                write_index(index_path, data)
                partial_path.unlink(missing_ok=True)
                completed += 1
                print(f"  Updated index.json ({len(saved)} slides).", flush=True)

            except Exception as exc:
                write_index(index_path, data)
                print("\n  ERROR: Lesson processing stopped.", file=sys.stderr, flush=True)
                print(f"  Stage: {stage_dir}", file=sys.stderr)
                print(f"  Lesson: {item.get('title', item.get('id', '?'))}", file=sys.stderr)
                print(f"  Last phase: {phase}", file=sys.stderr)
                print(f"  Reason: {describe_api_error(exc)}", file=sys.stderr)
                print(
                    "  Progress: this lesson was not added to index.json unless its "
                    "files had already been saved and indexed.",
                    file=sys.stderr,
                )
                print(
                    "  Resume: rerun the same command after resolving the issue.",
                    file=sys.stderr,
                )
                return 1

        write_index(index_path, data)
        print(f"\nFinished. Lessons generated: {completed}")

    finally:
        cleanup_uploads()

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
