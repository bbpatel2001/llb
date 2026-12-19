# R2 Answer Storage

The answer pipeline keeps question and answer metadata in MongoDB and stores larger answer bodies in Cloudflare R2. The API hydrates the answer body on read, so the frontend continues to use the existing answer response shape.

## Configuration

Set these variables in `backend/.env` or the deployment environment:

```env
ANSWER_STORAGE_PROVIDER=r2
R2_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
R2_BUCKET=llb-answers
R2_ACCESS_KEY_ID=<access-key-id>
R2_SECRET_ACCESS_KEY=<secret-access-key>
```

`R2_ENDPOINT` is the account-level S3-compatible endpoint. Do not include the bucket name in the endpoint.

## New assignment imports

The existing assignment import script can read the Downloads folder directly:

```powershell
$env:SEM1_ANSWERS_DIR='C:\Users\xeevi\Downloads'
npm run import:sem1-source-answers
```

The script matches the English and Gujarati source records to exam questions. With R2 enabled, it writes the answer body to `answers/{questionId}/{type}/{language}/{marks}.json` and stores only the R2 reference, word count, review state, and other metadata in MongoDB.

Use `--dry-run` to inspect matching without changing MongoDB or R2.

## Existing answer migration

After verifying the bucket and credentials, migrate existing MongoDB answer bodies:

```powershell
npm run migrate:answers-to-r2 -- --dry-run
npm run migrate:answers-to-r2
```

Use `--limit=10` for a small controlled test. Existing records remain readable during and after migration because the API supports both MongoDB-resident text and R2-backed content.

## AI translation from R2

The standalone `translate_r2_answers.py` script reads English answer metadata from MongoDB, reads the English answer body from R2, sends the question and answer to an OpenAI-compatible translation model, and writes the translated JSON body back under the matching language key:

```powershell
# Local dry run: no R2 or MongoDB writes
python translate_r2_answers.py --environment local --language gu --limit 1

# Production: load Mongo credentials automatically from eduction-atlas-credentials.env
python translate_r2_answers.py --environment production --language gu --limit 1 --write --confirm-production

# Translate one question's short/long answer records
python translate_r2_answers.py --environment production --language gu --question-id <question-id> --write --confirm-production
```

The script stores Gujarati answers under the same key structure, for example `answers/{questionId}/long/gu/25.json`, and creates/updates the corresponding MongoDB answer metadata with `translationStatus=review_required`. Use `--publish` only after language and legal review.

For local mode, the script loads `backend/.env` and uses the `llb` database. For production mode, it loads `backend/.env` plus `eduction-atlas-credentials.env`, removes `MONGODB_URI`, and uses the protected `CONNECTION_STRING` with database `llb_platform`. Production writes require `--confirm-production`.

Required settings are an AI key (`OPENAI_API_KEY`, `AI_API_KEY` or `GROQ_API_KEY`), `AI_TRANSLATION_MODEL` (optional), `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, and `R2_SECRET_ACCESS_KEY`. `R2_ENDPOINT` must be the account-level endpoint, such as `https://<account-id>.r2.cloudflarestorage.com`; do not include the bucket name in the hostname.
