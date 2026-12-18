export const ALLOWED_TONES = [
  "Mixed",
  "Mystery",
  "Romance",
  "Comedy",
  "Sci-Fi",
  "Horror",
] as const;

export type StoryTone = (typeof ALLOWED_TONES)[number];

export interface CaseTheory {
  genre: string;
  title: string;
  before: string;
  moment: string;
  after: string;
  twist: string;
}

export interface CaseReport {
  caseTitle: string;
  photoClues: [string, string, string];
  theories: [CaseTheory, CaseTheory, CaseTheory];
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function stripJsonCodeFence(text: string): string {
  const trimmed = text.trim();
  const fencedMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fencedMatch ? fencedMatch[1].trim() : trimmed;
}

function validateTheory(item: unknown): CaseTheory | null {
  if (!item || typeof item !== "object") return null;
  const candidate = item as Record<string, unknown>;

  if (
    !isNonEmptyString(candidate.genre) ||
    !isNonEmptyString(candidate.title) ||
    !isNonEmptyString(candidate.before) ||
    !isNonEmptyString(candidate.moment) ||
    !isNonEmptyString(candidate.after) ||
    !isNonEmptyString(candidate.twist)
  ) {
    return null;
  }

  return {
    genre: candidate.genre.trim(),
    title: candidate.title.trim(),
    before: candidate.before.trim(),
    moment: candidate.moment.trim(),
    after: candidate.after.trim(),
    twist: candidate.twist.trim(),
  };
}

export function parseAndValidateSingleTheory(
  rawText: string,
): CaseTheory | null {
  if (!rawText || !rawText.trim()) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(stripJsonCodeFence(rawText));
  } catch {
    return null;
  }

  return validateTheory(parsed);
}

export function parseAndValidateCaseReport(rawText: string): CaseReport | null {
  if (!rawText || !rawText.trim()) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(stripJsonCodeFence(rawText));
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== "object") return null;
  const obj = parsed as Record<string, unknown>;

  if (!isNonEmptyString(obj.caseTitle)) return null;

  if (!Array.isArray(obj.photoClues) || obj.photoClues.length !== 3) {
    return null;
  }
  const clues = obj.photoClues.map((clue) =>
    isNonEmptyString(clue) ? clue.trim() : null,
  );
  if (clues.some((clue) => clue === null)) return null;

  if (!Array.isArray(obj.theories) || obj.theories.length !== 3) {
    return null;
  }

  const theories: CaseTheory[] = [];
  for (const item of obj.theories) {
    const validTheory = validateTheory(item);
    if (!validTheory) return null;
    theories.push(validTheory);
  }

  // Ensure all 3 theories have distinct genres/tones
  const uniqueGenres = new Set(theories.map((t) => t.genre.toLowerCase()));
  if (uniqueGenres.size !== 3) return null;

  return {
    caseTitle: obj.caseTitle.trim(),
    photoClues: clues as [string, string, string],
    theories: theories as [CaseTheory, CaseTheory, CaseTheory],
  };
}

export const GEMINI_SINGLE_THEORY_SCHEMA = {
  type: "OBJECT",
  properties: {
    genre: {
      type: "STRING",
      description: "Genre or tone label for this theory.",
    },
    title: {
      type: "STRING",
      description: "Fictional episode or case theory title.",
    },
    before: {
      type: "STRING",
      description:
        "2-3 sentences describing what happened just before the photo was taken.",
    },
    moment: {
      type: "STRING",
      description:
        "2-3 sentences describing what is happening at the exact moment of the photo.",
    },
    after: {
      type: "STRING",
      description:
        "2-3 sentences describing what happened right after the shutter clicked.",
    },
    twist: {
      type: "STRING",
      description: "One-line final twist.",
    },
  },
  required: ["genre", "title", "before", "moment", "after", "twist"],
} as const;

export const GEMINI_CASE_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    caseTitle: {
      type: "STRING",
      description: "Evocative noir case file title for the photograph.",
    },
    photoClues: {
      type: "ARRAY",
      items: { type: "STRING" },
      minItems: 3,
      maxItems: 3,
      description:
        "Exactly 3 concrete visual observations noticed in the photograph.",
    },
    theories: {
      type: "ARRAY",
      minItems: 3,
      maxItems: 3,
      description:
        "Exactly 3 fictional backstories, each in a different genre/tone.",
      items: {
        type: "OBJECT",
        properties: {
          genre: {
            type: "STRING",
            description: "Distinct genre or tone label for this theory.",
          },
          title: {
            type: "STRING",
            description: "Fictional episode or case theory title.",
          },
          before: {
            type: "STRING",
            description:
              "2-3 sentences describing what happened just before the photo was taken.",
          },
          moment: {
            type: "STRING",
            description:
              "2-3 sentences describing what is happening at the exact moment of the photo.",
          },
          after: {
            type: "STRING",
            description:
              "2-3 sentences describing what happened right after the shutter clicked.",
          },
          twist: {
            type: "STRING",
            description: "One-line final twist.",
          },
        },
        required: ["genre", "title", "before", "moment", "after", "twist"],
      },
    },
  },
  required: ["caseTitle", "photoClues", "theories"],
} as const;
