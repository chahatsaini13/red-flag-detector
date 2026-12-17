# Red Flag Detector

Upload a one-to-one WhatsApp chat export and see behavior patterns from **both sides**, backed by exact quotes.
It describes patterns in messages. It does not judge anyone's character.

**Live:** https://red-flag-detector-lyart.vercel.app (the demo needs no login)

The backend runs on a free tier, so the first request after a quiet period can be slow.

## Features
- Android and iOS WhatsApp .txt import
- Stats for You vs Them: messages, who starts conversations, reply time, message length, questions asked
- Patterns such as effort imbalance, broken promises, guilt-tripping, love bombing, hot-cold and dismissing feelings
- Healthy signals such as apologies and follow-through
- Questions about your chat, answered with quotes
- Google login, daily usage limits and a delete-all-my-data button

## Architecture
Browser -> Next.js on Vercel -> FastAPI on Render -> Neon Postgres, Groq (Gemini as fallback)

## How it works
1. Parse the export and mask phone numbers, emails, links and both names.
2. Split the chat into sessions when there is a gap of more than 4 hours.
3. Send batches of recent sessions to the LLM with a fixed rubric.
4. Drop any finding whose quote is not in the source session.
5. For questions, send a short chat whole. For a long chat, the LLM suggests search words and Postgres ranks the sessions.

## Design decisions
- **Keyword search instead of embeddings.** The local embedding model needed more memory than the free host offers, and I did not want to send chats to another embedding API.
- **Backend closed to the public.** Every request needs an internal key, and the user ID comes from the verified session.
- **Per-user isolation.** Queries on user data filter by user ID, checked with a two-account test.

## Privacy
Chat text is masked before any AI call and before it is stored. Masking can miss nicknames, other people or places.
Masked text goes to Groq, and to Google Gemini as a fallback. On its free tier, Google may use it to improve its products.
Do not upload a chat you are not comfortable sharing this way.

## Limitations
- AI findings can be wrong or miss context. Read the quotes and decide yourself.
- Keyword search can miss indirectly worded moments in long chats.
- Only the most recent part of a long chat is analyzed by the AI.
- No group chats. Tested mainly on sample chats.

## Run locally
Needs Node.js, Python 3.11+, a Neon database, a Google OAuth client and a Groq API key.

1. Run api/schema.sql on your database.
2. Copy api/.env.example to api/.env and web/.env.example to web/.env.local, then fill them in. INTERNAL_API_KEY must match in both.
3. Start the backend (Windows):

~~~
cd api
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --port 8000
~~~

4. Start the frontend in a second terminal:

~~~
cd web
npm install
npm run dev
~~~
