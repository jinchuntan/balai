/**
 * Thin Anthropic SDK wrapper — one-shot calls only.
 *
 * Each tick makes at most one LLM call. No streaming needed for tick responses.
 */

import Anthropic from "@anthropic-ai/sdk";

const ORCHESTRATOR_MODEL =
  process.env.BALAI_ORCHESTRATOR_MODEL ?? "claude-sonnet-4-5-20250514";
const WORKER_MODEL =
  process.env.BALAI_WORKER_MODEL ?? "claude-haiku-4-5-20251001";

let client: Anthropic | null = null;

function getClient(): Anthropic {
  if (!client) {
    client = new Anthropic();
  }
  return client;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

/**
 * Call an agent's LLM with system prompt and conversation history.
 * Returns the text response.
 */
export async function callAgent(
  systemPrompt: string,
  messages: ChatMessage[],
  modelType: "orchestrator" | "worker" = "worker"
): Promise<string> {
  const model =
    modelType === "orchestrator" ? ORCHESTRATOR_MODEL : WORKER_MODEL;

  try {
    const response = await getClient().messages.create({
      model,
      max_tokens: 1024,
      system: systemPrompt,
      messages,
    });

    const block = response.content[0];
    if (block.type === "text") {
      return block.text;
    }
    return "[Agent produced no text response]";
  } catch (error) {
    const msg =
      error instanceof Error ? error.message : String(error);
    console.error(`LLM call failed: ${msg}`);
    return `[Agent encountered an error and cannot respond at this time.]`;
  }
}
