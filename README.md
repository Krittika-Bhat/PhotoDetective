# Photo Detective

A noir detective-themed Next.js web app where you drop an image onto a midnight desk and an AI detective invents three fictional backstories—each in a different genre—complete with visual clues, a `Before -> The Moment -> After` timeline, and a closing twist.

## Features

- **Noir Desk & Evidence Upload**: Drag-and-drop, file picker, or mobile camera upload for JPG, PNG, and WebP images up to 25 MB, resized and compressed client-side (max 1280px longest side) before upload.
- **Tone Selection**: Choose `Mixed` (default), `Mystery`, `Romance`, `Comedy`, `Sci-Fi`, or `Horror`.
- **Corkboard Case Results**: Pinned Polaroid, sticky-note visual clues, animated red SVG strings (desktop), and three case-file theory cards with typewriter text reveals.
- **Card Actions**: Reinvestigate a single theory (keeping or switching genre), copy the plain-text story, or mark a theory **SOLVED**.
- **Shareable 4:5 PNG Export**: Export the solved case file (Polaroid, case title, chosen story, and `SOLVED` stamp) on aged paper via `html-to-image`.
- **Case History**: Saves up to the last 10 cases in `localStorage` with a **Case files** side drawer to reopen or delete archived dossiers.

## Prerequisites

- **Node.js** 20+ (with `npm`)
- A **Google Gemini API key** from [Google AI Studio](https://aistudio.google.com/apikey)

## Environment Variables

Copy `.env.example` to `.env.local` in the project root:

```bash
cp .env.example .env.local
```

Set your Gemini API key inside `.env.local`:

```env
GEMINI_API_KEY=your_gemini_api_key_here

# Optional for local dev; recommended for serverless production (Upstash Redis free tier)
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
RATE_LIMIT_PER_MINUTE=5
RATE_LIMIT_DAILY_CAP=200
```

> `GEMINI_API_KEY` is read exclusively in `src/app/api/investigate/route.ts` on the server and is never exposed to the browser. Never commit `.env.local`.

## Setup & Running Locally

1. Install dependencies:

```bash
npm install
```

2. Start the development server:

```bash
npm run dev
```

3. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Available Scripts

- `npm run dev` — Start the Next.js development server (Turbopack)
- `npm run build` — Build the production bundle
- `npm run start` — Serve the production build
- `npm run lint` — Run ESLint checks
