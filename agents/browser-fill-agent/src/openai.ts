export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

type ChatResponse = {
  choices?: Array<{ message?: { content?: string } }>;
  error?: { message?: string };
};

export async function chatJSON(
  apiKey: string,
  messages: ChatMessage[],
  opts?: { model?: string; temperature?: number; signal?: AbortSignal }
): Promise<{ ok: true; raw: string } | { ok: false; reason: string }> {
  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      signal: opts?.signal,
      body: JSON.stringify({
        model: opts?.model ?? "gpt-4o-mini",
        temperature: opts?.temperature ?? 0,
        response_format: { type: "json_object" },
        messages,
      }),
    });

    const json = (await res.json()) as ChatResponse;
    if (!res.ok || json.error) {
      return { ok: false, reason: json.error?.message ?? `openai_${res.status}` };
    }

    return { ok: true, raw: json.choices?.[0]?.message?.content ?? "{}" };
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : "openai_error" };
  }
}

export function extractJSONBlock(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) return fenceMatch[1].trim();
  const first = trimmed.indexOf("{");
  const last = trimmed.lastIndexOf("}");
  if (first !== -1 && last > first) return trimmed.slice(first, last + 1);
  return trimmed;
}
