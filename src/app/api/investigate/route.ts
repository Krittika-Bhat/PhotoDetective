import { NextResponse, type NextRequest } from "next/server";
import {
  ALLOWED_TONES,
  GEMINI_CASE_RESPONSE_SCHEMA,
  GEMINI_SINGLE_THEORY_SCHEMA,
  parseAndValidateCaseReport,
  parseAndValidateSingleTheory,
  type CaseReport,
  type CaseTheory,
  type StoryTone,
} from "@/lib/caseSchema";
import { checkRateLimit } from "@/lib/rateLimit";
import { detectImageMimeFromBytes } from "@/lib/imageSignature";

const GEMINI_FLASH_MODELS = [
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-2.5-flash",
] as const;
const GEMINI_TIMEOUT_MS = 60_000;
const MAX_SERVER_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB safety cap after client compression
const BLOCKED_OR_INVALID_ERROR =
  "This evidence is too hot to handle. Try another photo.";

const SYSTEM_INSTRUCTION = [
  "You are a sharp-eyed, atmospheric noir photo detective writing fictional case files late at night.",
  "HARD RULES (MUST FOLLOW WITHOUT EXCEPTION):",
  "1. Every story you write is pure fiction inspired by visual cues in the photograph.",
  "2. NEVER identify real people, celebrities, or landmarks as real individuals, and NEVER guess real names, ages, ethnicities, nationalities, or private details from faces.",
  "3. Describe any people in the photo ONLY by visible clothing, posture, props, lighting, and facial expression as fictional characters.",
  "4. Return valid JSON matching the requested schema.",
  "5. photoClues must contain exactly 3 crisp visual observations grounded in the image.",
  "6. theories must contain exactly 3 items, and all 3 items MUST have distinct genre labels.",
  "7. Each of before, moment, and after must be 2 to 3 sentences in detective-noir prose. twist must be a single punchy line.",
].join("\n");

class UpstreamGeminiError extends Error {
  status: number;
  retryableModelFallback: boolean;

  constructor(
    status: number,
    message: string,
    retryableModelFallback = false,
  ) {
    super(message);
    this.status = status;
    this.retryableModelFallback = retryableModelFallback;
  }
}

interface ParsedInput {
  base64Data: string;
  mimeType: string;
  tone: StoryTone;
  mode: "full" | "single";
  targetGenre?: string;
  previousTitle?: string;
  caseTitle?: string;
}

function readOptionalShortString(value: unknown, maxLen: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLen) : undefined;
}

function getClientKey(request: NextRequest): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "local";
}

function normalizeTone(rawTone: unknown): StoryTone | null {
  if (rawTone === undefined || rawTone === null || rawTone === "") {
    return "Mixed";
  }
  if (typeof rawTone !== "string") return null;
  const trimmed = rawTone.trim();
  return ALLOWED_TONES.includes(trimmed as StoryTone)
    ? (trimmed as StoryTone)
    : null;
}

async function parseRequestInput(
  request: NextRequest,
): Promise<ParsedInput | NextResponse> {
  const contentType = request.headers.get("content-type") || "";

  if (contentType.includes("multipart/form-data")) {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json(
        { error: "Could not read the uploaded evidence form data." },
        { status: 400 },
      );
    }

    const tone = normalizeTone(formData.get("tone"));
    if (!tone) {
      return NextResponse.json(
        { error: "Unsupported story tone requested." },
        { status: 400 },
      );
    }

    const rawMode = formData.get("mode");
    const mode =
      rawMode === "single"
        ? "single"
        : rawMode === null || rawMode === "" || rawMode === "full"
          ? "full"
          : null;
    if (!mode) {
      return NextResponse.json(
        { error: "Unsupported investigation mode requested." },
        { status: 400 },
      );
    }

    const targetGenre =
      readOptionalShortString(formData.get("targetGenre"), 60) ??
      (tone === "Mixed" ? "Noir Mystery" : tone);
    const previousTitle = readOptionalShortString(
      formData.get("previousTitle"),
      120,
    );
    const caseTitle = readOptionalShortString(formData.get("caseTitle"), 120);

    const imageEntry = formData.get("image");
    if (!(imageEntry instanceof File)) {
      return NextResponse.json(
        { error: "No photographic evidence was attached to this case." },
        { status: 400 },
      );
    }

    if (imageEntry.size === 0 || imageEntry.size > MAX_SERVER_IMAGE_BYTES) {
      return NextResponse.json(
        { error: "Uploaded image size is outside accepted limits." },
        { status: 400 },
      );
    }

    const arrayBuffer = await imageEntry.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    const detectedMime = detectImageMimeFromBytes(bytes);

    if (!detectedMime) {
      return NextResponse.json(
        {
          error:
            "Nice try, gumshoe — those bytes aren't a real JPG, PNG, or WebP image.",
        },
        { status: 400 },
      );
    }

    const base64Data = Buffer.from(arrayBuffer).toString("base64");
    return {
      base64Data,
      mimeType: detectedMime,
      tone,
      mode,
      targetGenre,
      previousTitle,
      caseTitle,
    };
  }

  if (contentType.includes("application/json")) {
    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "Malformed JSON request body." },
        { status: 400 },
      );
    }

    const tone = normalizeTone(body.tone);
    if (!tone) {
      return NextResponse.json(
        { error: "Unsupported story tone requested." },
        { status: 400 },
      );
    }

    const mode =
      body.mode === "single"
        ? "single"
        : body.mode === undefined || body.mode === null || body.mode === "full"
          ? "full"
          : null;
    if (!mode) {
      return NextResponse.json(
        { error: "Unsupported investigation mode requested." },
        { status: 400 },
      );
    }

    const targetGenre =
      readOptionalShortString(body.targetGenre, 60) ??
      (tone === "Mixed" ? "Noir Mystery" : tone);
    const previousTitle = readOptionalShortString(body.previousTitle, 120);
    const caseTitle = readOptionalShortString(body.caseTitle, 120);

    const rawDataUrl =
      typeof body.imageDataUrl === "string" ? body.imageDataUrl : null;
    const rawBase64 =
      typeof body.imageBase64 === "string" ? body.imageBase64 : null;

    let base64Data = rawBase64 || "";

    if (rawDataUrl) {
      const match = rawDataUrl.match(
        /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/,
      );
      if (!match) {
        return NextResponse.json(
          { error: "Invalid image data URL format." },
          { status: 400 },
        );
      }
      base64Data = match[2];
    }

    if (!base64Data) {
      return NextResponse.json(
        { error: "Valid JPG, PNG, or WebP image data is required." },
        { status: 400 },
      );
    }

    const decodedBuffer = Buffer.from(base64Data, "base64");
    if (
      decodedBuffer.length === 0 ||
      decodedBuffer.length > MAX_SERVER_IMAGE_BYTES
    ) {
      return NextResponse.json(
        { error: "Image payload size is outside accepted limits." },
        { status: 400 },
      );
    }

    const detectedMime = detectImageMimeFromBytes(
      new Uint8Array(decodedBuffer.buffer, decodedBuffer.byteOffset, decodedBuffer.byteLength),
    );
    if (!detectedMime) {
      return NextResponse.json(
        {
          error:
            "Nice try, gumshoe — those bytes aren't a real JPG, PNG, or WebP image.",
        },
        { status: 400 },
      );
    }

    return {
      base64Data,
      mimeType: detectedMime,
      tone,
      mode,
      targetGenre,
      previousTitle,
      caseTitle,
    };
  }

  return NextResponse.json(
    { error: "Send multipart/form-data or application/json." },
    { status: 415 },
  );
}

function buildUserPrompt(input: ParsedInput, isRetry: boolean): string {
  if (input.mode === "single") {
    const genre = input.targetGenre || "Noir Mystery";
    const contextLines = [
      "Examine this photograph again as evidence on your midnight desk.",
      `Write ONE brand-new fictional backstory in the "${genre}" genre (set genre exactly to "${genre}").`,
    ];
    if (input.caseTitle) {
      contextLines.push(`Case file context: "${input.caseTitle}".`);
    }
    if (input.previousTitle) {
      contextLines.push(
        `Do NOT reuse or closely imitate the previous theory titled "${input.previousTitle}" — invent a completely fresh premise, angle, and twist.`,
      );
    }
    contextLines.push(
      "Remember: treat any figures strictly as fictional characters described only by visible clothing, posture, expression, and surroundings—never real names, ages, ethnicities, or private details.",
      "Return ONLY valid JSON for this single theory object with genre, title, before, moment, after (each 2-3 sentences), and twist (one line)." +
        (isRetry
          ? "\nIMPORTANT: Your previous response was malformed or missed required fields. Output ONLY valid JSON matching the single-theory schema."
          : ""),
    );
    return contextLines.join("\n\n");
  }

  const toneInstruction =
    input.tone === "Mixed"
      ? "Choose 3 contrasting genres/tones across the 3 theories (for example: Noir Mystery, Sci-Fi, Romance, Comedy, or Horror)."
      : `Center the investigation around the "${input.tone}" tone, giving each of the 3 theories a distinct sub-genre label within or adjacent to ${input.tone} (all 3 genre strings must be different).`;

  const retryNote = isRetry
    ? "\nIMPORTANT: Your previous response was malformed or missed required fields. Output ONLY valid JSON matching the exact schema with 3 photoClues and 3 theories with distinct genres."
    : "";

  return [
    "Examine this photograph as evidence on your midnight desk.",
    toneInstruction,
    "Remember: treat any figures strictly as fictional characters described only by visible clothing, posture, expression, and surroundings—never real names, ages, ethnicities, or private details.",
    "Return the structured JSON dossier with caseTitle, 3 photoClues, and 3 theories (before, moment, after each 2-3 sentences; twist one line)." +
      retryNote,
  ].join("\n\n");
}

interface GeminiResponsePayload {
  promptFeedback?: {
    blockReason?: string;
  };
  candidates?: Array<{
    finishReason?: string;
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  error?: {
    message?: string;
    code?: number;
  };
}

async function callGeminiModelOnce(
  model: string,
  apiKey: string,
  input: ParsedInput,
  isRetry: boolean,
): Promise<string> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      signal: controller.signal,
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: SYSTEM_INSTRUCTION }],
        },
        contents: [
          {
            role: "user",
            parts: [
              {
                inline_data: {
                  mime_type: input.mimeType,
                  data: input.base64Data,
                },
              },
              {
                text: buildUserPrompt(input, isRetry),
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema:
            input.mode === "single"
              ? GEMINI_SINGLE_THEORY_SCHEMA
              : GEMINI_CASE_RESPONSE_SCHEMA,
          temperature: isRetry ? 0.65 : 0.9,
        },
      }),
    });

    const data = (await response
      .json()
      .catch(() => null)) as GeminiResponsePayload | null;

    if (!response.ok) {
      if (response.status === 429) {
        throw new UpstreamGeminiError(
          429,
          "The informant line is busy right now. Wait a moment and try again.",
          true,
        );
      }
      if (response.status === 401 || response.status === 403) {
        throw new UpstreamGeminiError(
          502,
          "The precinct's credentials were rejected by the lab.",
        );
      }
      if (response.status >= 500 || response.status === 404) {
        throw new UpstreamGeminiError(
          503,
          "The precinct switchboard is flooded right now. Wait a moment and try again.",
          true,
        );
      }
      const upstreamMsg = data?.error?.message;
      throw new UpstreamGeminiError(
        400,
        upstreamMsg || "The detective lab couldn't read that request.",
      );
    }

    if (data?.promptFeedback?.blockReason) {
      throw new UpstreamGeminiError(422, BLOCKED_OR_INVALID_ERROR);
    }

    const candidate = data?.candidates?.[0];
    if (!candidate) {
      throw new UpstreamGeminiError(422, BLOCKED_OR_INVALID_ERROR);
    }

    if (candidate.finishReason && candidate.finishReason !== "STOP") {
      throw new UpstreamGeminiError(422, BLOCKED_OR_INVALID_ERROR);
    }

    const text =
      candidate.content?.parts
        ?.map((part) => part.text ?? "")
        .join("")
        .trim() ?? "";

    if (!text) {
      throw new UpstreamGeminiError(422, BLOCKED_OR_INVALID_ERROR);
    }

    return text;
  } catch (error) {
    if (error instanceof UpstreamGeminiError) {
      throw error;
    }
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new UpstreamGeminiError(
        504,
        "The investigation timed out waiting on the lab. Give it another shot.",
      );
    }
    throw new UpstreamGeminiError(
      502,
      "Could not reach the detective lab. Check your network and try again.",
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

async function callGeminiOnce(
  apiKey: string,
  input: ParsedInput,
  isRetry: boolean,
): Promise<string> {
  let lastError: UpstreamGeminiError | null = null;

  for (const model of GEMINI_FLASH_MODELS) {
    try {
      return await callGeminiModelOnce(model, apiKey, input, isRetry);
    } catch (error) {
      if (
        error instanceof UpstreamGeminiError &&
        error.retryableModelFallback
      ) {
        lastError = error;
        continue;
      }
      throw error;
    }
  }

  throw (
    lastError ??
    new UpstreamGeminiError(
      503,
      "The precinct switchboard is flooded right now. Wait a moment and try again.",
    )
  );
}

export async function POST(request: NextRequest) {
  const clientKey = getClientKey(request);
  const limit = await checkRateLimit(clientKey);
  if (!limit.allowed) {
    const errorMessage =
      limit.reason === "daily_cap"
        ? "The precinct's out of ink for today — daily case limit reached. Come back tomorrow."
        : `Slow down, gumshoe — too many files on my desk. Try again in ${limit.retryAfterSeconds}s.`;

    return NextResponse.json(
      { error: errorMessage },
      {
        status: 429,
        headers: {
          "Retry-After": String(limit.retryAfterSeconds),
          "X-RateLimit-Limit": String(limit.limit),
          "X-RateLimit-Remaining": "0",
        },
      },
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "Server is missing GEMINI_API_KEY. Add it to .env.local and restart the dev server.",
      },
      { status: 500 },
    );
  }

  const parsedInput = await parseRequestInput(request);
  if (parsedInput instanceof NextResponse) {
    return parsedInput;
  }

  try {
    if (parsedInput.mode === "single") {
      let theory: CaseTheory | null = null;

      for (let attempt = 0; attempt < 2; attempt++) {
        const rawText = await callGeminiOnce(apiKey, parsedInput, attempt === 1);
        theory = parseAndValidateSingleTheory(rawText);
        if (theory) break;
      }

      if (!theory) {
        return NextResponse.json(
          { error: BLOCKED_OR_INVALID_ERROR },
          { status: 422 },
        );
      }

      const finalTheory: CaseTheory = {
        ...theory,
        genre: parsedInput.targetGenre || theory.genre,
      };

      return NextResponse.json({ theory: finalTheory }, { status: 200 });
    }

    let report: CaseReport | null = null;

    // Attempt 1 + single retry if JSON is malformed or fails schema validation
    for (let attempt = 0; attempt < 2; attempt++) {
      const rawText = await callGeminiOnce(apiKey, parsedInput, attempt === 1);
      report = parseAndValidateCaseReport(rawText);
      if (report) break;
    }

    if (!report) {
      return NextResponse.json(
        { error: BLOCKED_OR_INVALID_ERROR },
        { status: 422 },
      );
    }

    return NextResponse.json(report, { status: 200 });
  } catch (error) {
    if (error instanceof UpstreamGeminiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    return NextResponse.json(
      { error: "Unexpected error while investigating the photo." },
      { status: 500 },
    );
  }
}
