"""Translate English answer bodies from R2 and write target-language copies back to R2.

The current LLB schema stores question/answer metadata in MongoDB and large answer
bodies in Cloudflare R2. This script therefore reads the question context from
MongoDB and the English answer body from R2, sends both to an OpenAI-compatible
chat-completions API, and writes the translated body to the matching language key.

Safe usage:
  python translate_r2_answers.py --environment local --language gu --limit 1
  python translate_r2_answers.py --environment production --language gu --limit 1 --write --confirm-production
  python translate_r2_answers.py --environment production --language gu --question-id <id> --write --confirm-production

Without --write the script performs a dry run and makes no R2 or MongoDB changes.
Translations are saved as review_required unless --publish is explicitly supplied.
Do not use --publish before legal/language review.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

try:
    from bson import ObjectId
    from openai import OpenAI
    from pymongo import MongoClient
    import boto3
except ImportError as exc:  # pragma: no cover - exercised by the setup command
    ObjectId = OpenAI = MongoClient = boto3 = None  # type: ignore[assignment]
    IMPORT_ERROR = exc
else:
    IMPORT_ERROR = None


LANGUAGES = {
    "gu": "Gujarati",
    "mr": "Marathi",
    "hi": "Hindi",
    "ta": "Tamil",
    "te": "Telugu",
    "or": "Odia",
    "kn": "Kannada",
}
ANSWER_TYPES = {"short", "long", "standard", "mcq", "case_study"}


def load_env_file(path: Path, overwrite: bool = False) -> None:
    if not path.exists():
        return
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if overwrite:
            os.environ[key] = value
        else:
            os.environ.setdefault(key, value)


def configure_connection(environment: str, env_file: str, production_credentials: str) -> None:
    """Load local/R2 settings and optionally the protected production Mongo settings."""
    load_env_file(Path(env_file))
    if environment == "production":
        credentials_path = Path(production_credentials)
        if not credentials_path.exists():
            raise SystemExit(f"Production credentials file not found: {credentials_path}")
        # The protected file supplies CONNECTION_STRING, username and password.
        # Keep R2/API settings from backend/.env unless explicitly supplied in
        # the process environment.
        load_env_file(credentials_path, overwrite=True)
        os.environ.pop("MONGODB_URI", None)
        os.environ["MONGODB_DB_NAME"] = "llb_platform"
    else:
        os.environ.setdefault("MONGODB_DB_NAME", "llb")


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def word_count(text: str) -> int:
    return len(re.findall(r"\S+", text.strip()))


def answer_marks(answer: dict[str, Any]) -> int:
    return int(answer.get("targetMarks") or (5 if answer.get("type") == "short" else 25))


def storage_key(answer: dict[str, Any]) -> str:
    return str((answer.get("contentStorage") or {}).get("key") or "")


def target_key(source_key: str, target_language: str, question_id: str, answer_type: str, marks: int) -> str:
    # Standard keys are answers/{question}/{type}/{language}/{marks}.json.
    # Legacy migrations may append an answer id after the marks; preserve that
    # suffix while changing only the language namespace.
    match = re.match(r"^(answers/[^/]+/[^/]+/)([^/]+)(/.*)$", source_key)
    if match:
        return f"{match.group(1)}{target_language}{match.group(3)}"
    return f"answers/{question_id}/{answer_type}/{target_language}/{marks}.json"


def read_answer_body(s3: Any, bucket: str, answer: dict[str, Any]) -> str:
    inline = answer.get("text")
    if isinstance(inline, str) and inline.strip():
        return inline.strip()
    key = storage_key(answer)
    if not key:
        raise RuntimeError(f"Answer {answer['_id']} has no inline text or R2 key")
    payload = s3.get_object(Bucket=bucket, Key=key)["Body"].read()
    content = json.loads(payload.decode("utf-8"))
    text = content.get("text")
    if not isinstance(text, str) or not text.strip():
        raise RuntimeError(f"R2 object {key} has no usable text")
    return text.strip()


def put_answer_body(s3: Any, bucket: str, key: str, text: str) -> dict[str, Any]:
    body = json.dumps({"text": text}, ensure_ascii=False).encode("utf-8")
    s3.put_object(Bucket=bucket, Key=key, Body=body, ContentType="application/json")
    return {
        "provider": "r2",
        "key": key,
        "contentType": "application/json",
        "bytes": len(body),
        "sha256": hashlib.sha256(body).hexdigest(),
    }


def translate(ai: Any, question_text: str, source_text: str, language: str, marks: int, model: str) -> str:
    response = ai.chat.completions.create(
        model=model,
        temperature=0.15,
        max_tokens=7000,
        messages=[
            {
                "role": "system",
                "content": (
                    "You are a senior Indian law professor and native legal-language editor. "
                    "Translate the complete answer; do not summarize, shorten, omit, or add law. "
                    "Preserve every heading, paragraph, explanation, example, case, limitation, "
                    "legal distinction, maxim, number, date, section, and conclusion. Keep case "
                    "names, citations, Latin maxims, statute names, sections, and dates exactly as "
                    "written. Return only the translated answer. Preserve Markdown headings and "
                    "paragraph structure."
                ),
            },
            {
                "role": "user",
                "content": (
                    f"Translate this complete {marks}-mark law answer into {LANGUAGES[language]}. "
                    "Use the question only as legal context and maintain equivalent coverage.\n\n"
                    f"QUESTION:\n{question_text}\n\nENGLISH ANSWER:\n{source_text}"
                ),
            },
        ],
    )
    text = (response.choices[0].message.content or "").strip()
    if not text:
        raise RuntimeError("AI returned an empty translation")
    return text


def mongo_uri() -> str:
    uri = os.getenv("MONGODB_URI") or os.getenv("CONNECTION_STRING")
    if not uri:
        raise SystemExit("Set MONGODB_URI or CONNECTION_STRING")
    return uri


def main() -> int:
    parser = argparse.ArgumentParser(description="Translate R2-backed English LLB answers.")
    parser.add_argument("--environment", choices=["local", "production"], default="local")
    parser.add_argument("--language", required=True, choices=sorted(LANGUAGES))
    parser.add_argument("--question-id", help="Translate only one MongoDB question id")
    parser.add_argument("--subject", help="Case-insensitive exact subject filter")
    parser.add_argument("--answer-type", choices=sorted(ANSWER_TYPES))
    parser.add_argument("--limit", type=int, help="Maximum answer records to process")
    parser.add_argument("--env-file", default="backend/.env")
    parser.add_argument("--production-credentials", default="eduction-atlas-credentials.env")
    parser.add_argument("--model", default=None, help="Override AI_TRANSLATION_MODEL")
    parser.add_argument("--delay", type=float, default=1.0)
    parser.add_argument("--write", action="store_true", help="Write translated objects and metadata")
    parser.add_argument("--confirm-production", action="store_true", help="Required for production mode")
    parser.add_argument("--publish", action="store_true", help="Mark translations published; use only after review")
    parser.add_argument("--force", action="store_true", help="Translate even when the target is current")
    args = parser.parse_args()

    if IMPORT_ERROR is not None:
        missing_name = getattr(IMPORT_ERROR, "name", "a required package")
        raise SystemExit(
            f"Missing Python dependency '{missing_name}'. Install with: "
            "pip install -r requirements_translate.txt"
        ) from IMPORT_ERROR
    if args.publish and not args.write:
        raise SystemExit("--publish requires --write")
    if args.environment == "production" and not args.confirm_production:
        raise SystemExit("Production mode requires --confirm-production")

    configure_connection(args.environment, args.env_file, args.production_credentials)
    ai_key = os.getenv("OPENAI_API_KEY") or os.getenv("AI_API_KEY") or os.getenv("GROQ_API_KEY")
    required = ["R2_ENDPOINT", "R2_BUCKET", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"]
    missing = [name for name in required if not os.getenv(name)]
    if not ai_key:
        missing.append("OPENAI_API_KEY (or AI_API_KEY/GROQ_API_KEY)")
    if missing:
        raise SystemExit(f"Missing configuration: {', '.join(missing)}")

    mongo = MongoClient(mongo_uri(), serverSelectionTimeoutMS=10000)
    db = mongo[os.getenv("MONGODB_DB_NAME", "llb_platform")]
    questions = db["questions"]
    answers = db["answers"]
    s3 = boto3.client(
        "s3",
        region_name="auto",
        endpoint_url=os.environ["R2_ENDPOINT"],
        aws_access_key_id=os.environ["R2_ACCESS_KEY_ID"],
        aws_secret_access_key=os.environ["R2_SECRET_ACCESS_KEY"],
    )
    if os.getenv("OPENAI_API_KEY") or os.getenv("AI_API_KEY"):
        base_url = os.getenv("OPENAI_API_URL", "https://api.openai.com/v1").replace("/chat/completions", "")
        model = args.model or os.getenv("AI_TRANSLATION_MODEL", "gpt-4o-mini")
    else:
        base_url = os.getenv("GROQ_API_URL", "https://api.groq.com/openai/v1").replace("/chat/completions", "")
        model = args.model or os.getenv("AI_TRANSLATION_MODEL", "llama-3.3-70b-versatile")
    ai = OpenAI(api_key=ai_key, base_url=base_url)

    question_filter: dict[str, Any] = {"questionNumber": {"$not": {"$regex": r"^SYL-", "$options": "i"}}}
    if args.question_id:
        question_filter = {"_id": ObjectId(args.question_id)}
    if args.subject:
        question_filter["subject"] = {"$regex": f"^{re.escape(args.subject)}$", "$options": "i"}

    processed = skipped = failed = scanned = 0
    for question in questions.find(question_filter, {"questionText": 1, "questionTextGu": 1, "subject": 1}).sort("_id", 1):
        source_filter: dict[str, Any] = {
            "questionId": question["_id"],
            "$or": [{"language": "en"}, {"language": {"$exists": False}}],
            "contentStorage.provider": "r2",
        }
        if args.answer_type:
            source_filter["type"] = args.answer_type
        for source in answers.find(source_filter).sort([("type", 1), ("targetMarks", 1)]):
            if args.limit and processed >= args.limit:
                break
            scanned += 1
            qid = str(question["_id"])
            answer_type = source.get("type", "standard")
            marks = answer_marks(source)
            target = answers.find_one({"questionId": question["_id"], "type": answer_type, "targetMarks": source.get("targetMarks"), "language": args.language})
            source_version = int(source.get("sourceVersion") or 1)
            if not args.force and target and target.get("sourceAnswerId") == source["_id"] and int(target.get("sourceVersion") or 1) == source_version:
                skipped += 1
                continue
            try:
                source_text = read_answer_body(s3, os.environ["R2_BUCKET"], source)
                print(json.dumps({"status": "would_translate" if not args.write else "translating", "questionId": qid, "type": answer_type, "marks": marks, "language": args.language}, ensure_ascii=False), flush=True)
                translated = translate(ai, question.get("questionText", ""), source_text, args.language, marks, model)
                new_key = target_key(storage_key(source), args.language, qid, answer_type, marks)
                if not args.write:
                    print(json.dumps({"status": "dry_run", "r2Key": new_key, "wordCount": word_count(translated)}, ensure_ascii=False), flush=True)
                    processed += 1
                    continue
                storage = put_answer_body(s3, os.environ["R2_BUCKET"], new_key, translated)
                status = "published" if args.publish else "review_required"
                answers.update_one(
                    {"questionId": question["_id"], "type": answer_type, "targetMarks": source.get("targetMarks"), "language": args.language},
                    {"$set": {
                        "paperId": source.get("paperId"), "contentStorage": storage, "wordCount": word_count(translated),
                        "sourceAnswerId": source["_id"], "sourceLanguage": "en", "sourceVersion": source_version,
                        "translationStatus": status, "generatedBy": "ai", "verified": False,
                        "reviewStatus": "approved" if args.publish else "review_required", "legalStatus": "review_required",
                        "reviewNotes": "AI translation; language and legal review required before approval.",
                        "keyPoints": source.get("keyPoints", []), "studyTips": source.get("studyTips", []),
                        "difficulty": source.get("difficulty"), "sources": source.get("sources", []),
                    }, "$unset": {"text": "", "formattedContent": ""}},
                    upsert=True,
                )
                processed += 1
                print(json.dumps({"status": "written", "questionId": qid, "type": answer_type, "marks": marks, "language": args.language, "r2Key": new_key}, ensure_ascii=False), flush=True)
                time.sleep(max(args.delay, 0))
            except Exception as exc:  # continue safely; rerun with --force for failed records
                failed += 1
                print(json.dumps({"status": "failed", "questionId": qid, "type": answer_type, "error": str(exc)}, ensure_ascii=False), file=sys.stderr, flush=True)

    mongo.close()
    print(json.dumps({"scanned": scanned, "processed": processed, "skipped": skipped, "failed": failed, "language": args.language, "write": args.write}, ensure_ascii=False, indent=2))
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
