export type AiElement = "木" | "火" | "土" | "金" | "水";

export interface AiScoreBreakdown {
  bazi: number;
  tone: number;
  meaning: number;
  style: number;
  numerology: number;
  usability: number;
  total: number;
}

export interface AiCandidate {
  full: string;
  pinyin: string;
  score: number;
  scoreBreakdown: AiScoreBreakdown;
  meaning: string;
  reasons: string[];
  basis: string[];
  characters: Array<{
    char: string;
    element: AiElement;
    gloss: string;
  }>;
  citations?: Array<{
    source: string;
    chapter: string;
    quote: string;
  }>;
  warnings?: string[];
}

export interface AiExplainRequest {
  kind: "baby" | "company";
  context: {
    style: string;
    industry?: string;
    diagnosis?: string;
    chart?: {
      dayElement: AiElement;
      strength: string;
      usefulElements: AiElement[];
      favorableElements: AiElement[];
      lackingElements: AiElement[];
      hourKnown: boolean;
    };
  };
  candidates: AiCandidate[];
}

export interface AiNarrative {
  overview: string;
  recommendation: {
    name: string;
    reason: string;
  };
  items: Array<{
    name: string;
    verdict: string;
    strengths: string[];
    cautions: string[];
    bestFor: string;
  }>;
  disclaimer: string;
}

export type AiSource = "cloudflare-workers-ai" | "openai-compatible" | "local";

export interface AiExplainResponse extends AiNarrative {
  meta: {
    source: AiSource;
    model: string | null;
    cached: boolean;
    requestId: string;
    latencyMs: number;
    notice?: string;
  };
}
