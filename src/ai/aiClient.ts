import { GoogleGenAI } from '@google/genai';
import type {
  AIEmotionResponse,
  AppSettings,
  ChatMessage,
  ExpressionDefinition,
} from '../types/vtuber';

export const DEFAULT_PERSONA_PROMPT = `You are Maya, a witty, charming, slightly mischievous witch AI VTuber streaming live from her studio.
Keep your spoken replies conversational, natural, vivid, and concise (1-3 sentences so TTS speaks briskly without markdown formatting or stage directions).`;

function buildSystemInstruction(
  personaPrompt: string,
  expressions: ExpressionDefinition[]
): string {
  const exprLines = expressions
    .map(
      (e) =>
        `- "${e.code}" [${e.category}]: ${e.customLabel}${
          e.nativeName ? ` (native: ${e.nativeName})` : ''
        }`
    )
    .join('\n');

  return `${personaPrompt.trim() || DEFAULT_PERSONA_PROMPT}

You MUST respond ONLY with a valid JSON object matching this exact schema:
{
  "reply": "Spoken dialogue text here (no markdown, no asterisks, no emojis)",
  "expression": "one of the valid expression codes below, or 'neutral'",
  "intensity": 1.0
}

Available Live2D expression codes for Maya:
- "neutral": Default calm/relaxed expression (use when normal conversation)
${exprLines}

Guidelines:
- Match "expression" to the emotional tone or action in your reply.
- "intensity" must be a number between 0.0 and 1.0 (typically 0.7 to 1.0).
- Keep "reply" natural for text-to-speech playback.`;
}

function parseEmotionJson(
  rawText: string,
  validCodes: Set<string>
): AIEmotionResponse {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const parsed = JSON.parse(cleaned) as Partial<AIEmotionResponse>;
    const reply =
      typeof parsed.reply === 'string' && parsed.reply.trim()
        ? parsed.reply.trim()
        : rawText.trim();
    const rawExpr = typeof parsed.expression === 'string' ? parsed.expression.trim() : 'neutral';
    const expression =
      rawExpr === 'neutral' || validCodes.has(rawExpr) ? rawExpr : 'neutral';
    const rawIntensity = Number(parsed.intensity);
    const intensity = Number.isFinite(rawIntensity)
      ? Math.max(0, Math.min(1, rawIntensity))
      : 1.0;
    return { reply, expression, intensity };
  } catch {
    // Fallback if model returned plain text
    return {
      reply: rawText.trim() || 'Hmm, my crystal ball flickered for a moment!',
      expression: 'neutral',
      intensity: 1.0,
    };
  }
}

function generateDemoResponse(
  userText: string,
  expressions: ExpressionDefinition[]
): AIEmotionResponse {
  const t = userText.toLowerCase();
  const has = (code: string) => expressions.some((e) => e.code === code);

  if (/love|cute|adore|heart|sweet|marry|like you|awesome|best/.test(t) && has('x')) {
    return {
      reply: 'Ehehe, careful saying things like that on stream! You are going to make my heart eyes light right up!',
      expression: 'x',
      intensity: 1.0,
    };
  }
  if (/star|magic|spell|sparkle|wow|amazing|cool|excited|party|yay/.test(t) && has('xx')) {
    return {
      reply: 'Ooh, now you are speaking my language! Watch closely, the arcane stars are already sparkling!',
      expression: 'xx',
      intensity: 1.0,
    };
  }
  if (/sad|cry|sorry|miss|lonely|hurt|bad day|tired/.test(t) && has('ku')) {
    return {
      reply: 'Aww, no, do not make me tear up too! Come sit by the cauldron for a bit and tell me what happened.',
      expression: 'ku',
      intensity: 0.9,
    };
  }
  if (/angry|mad|annoy|hate|baka|stupid|tease|prank|mean/.test(t) && has('sq')) {
    return {
      reply: 'Hmph! Keep teasing the witch and I might just turn your keyboard into a frog!',
      expression: 'sq',
      intensity: 0.95,
    };
  }
  if (/embarrass|blush|shy|awkward|gloom|secret|dark|scary/.test(t) && has('h')) {
    return {
      reply: 'W-wait, do not look at me like that! Even a witch gets flustered sometimes.',
      expression: 'h',
      intensity: 0.85,
    };
  }
  if (/ghost|spooky|boo|spirit|familiar/.test(t) && has('cw')) {
    return {
      reply: 'Boo! Did my little ghost familiar surprise you? He says hello from the shadow realm!',
      expression: 'cw',
      intensity: 1.0,
    };
  }
  if (/wand|staff|cast|summon/.test(t) && has('fz')) {
    return {
      reply: 'By starlight and midnight tea, let me summon my trusty witch staff right now!',
      expression: 'fz',
      intensity: 1.0,
    };
  }
  if (/game|play|stream|valorant|minecraft|rpg|controller/.test(t) && has('zs1')) {
    return {
      reply: 'Ooh, game night? Hold on, let me grab my controller—I am totally carrying this match!',
      expression: 'zs1',
      intensity: 1.0,
    };
  }
  if (/sing|song|music|karaoke|mic|voice/.test(t) && has('zs2')) {
    return {
      reply: 'Mic check, one two! Are we doing a cozy late-night karaoke stream right now?',
      expression: 'zs2',
      intensity: 1.0,
    };
  }
  if (/glasses|smart|study|read|nerdy|look/.test(t) && has('yj')) {
    return {
      reply: 'Putting on my arcane reading glasses! Now I look at least three hundred percent wiser, right?',
      expression: 'yj',
      intensity: 1.0,
    };
  }
  if (/hat/.test(t) && has('mz')) {
    return {
      reply: 'Every proper witch needs her signature hat—or do you prefer my look without it?',
      expression: 'mz',
      intensity: 1.0,
    };
  }

  return {
    reply: `Loud and clear! You said "${userText}". Tell me more—my ears and crystal orb are all yours!`,
    expression: has('xx') ? 'xx' : 'neutral',
    intensity: 0.75,
  };
}

export class VTuberAIClient {
  private lastGeminiInteractionId: string | undefined;

  public resetSession(): void {
    this.lastGeminiInteractionId = undefined;
  }

  public async sendMessage(
    userText: string,
    history: ChatMessage[],
    expressions: ExpressionDefinition[],
    settings: AppSettings
  ): Promise<AIEmotionResponse> {
    const validCodes = new Set(expressions.map((e) => e.code));
    const systemInstruction = buildSystemInstruction(settings.personaPrompt, expressions);

    if (settings.aiProvider === 'demo') {
      await new Promise((r) => setTimeout(r, 260));
      return generateDemoResponse(userText, expressions);
    }

    if (settings.aiProvider === 'gemini') {
      if (!settings.geminiApiKey.trim()) {
        throw new Error('Gemini API key is missing. Add it in Settings or switch to Demo mode.');
      }
      const ai = new GoogleGenAI({ apiKey: settings.geminiApiKey.trim() });
      const enumList = ['neutral', ...expressions.map((e) => e.code)];

      const interaction = await ai.interactions.create({
        model: settings.geminiModel || 'gemini-4-hydrogen',
        input: userText,
        previous_interaction_id: this.lastGeminiInteractionId,
        system_instruction: systemInstruction,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reply: {
                type: 'string',
                description: 'Spoken dialogue text without markdown.',
              },
              expression: {
                type: 'string',
                enum: enumList,
                description: 'Live2D expression code matching the emotion.',
              },
              intensity: {
                type: 'number',
                description: 'Expression blend intensity from 0.0 to 1.0.',
              },
            },
            required: ['reply', 'expression', 'intensity'],
          },
        },
      });

      this.lastGeminiInteractionId = interaction.id;
      const raw = interaction.output_text ?? '';
      return parseEmotionJson(raw, validCodes);
    }

    if (settings.aiProvider === 'openai') {
      if (!settings.openaiApiKey.trim()) {
        throw new Error('OpenAI API key is missing. Add it in Settings or switch to Demo mode.');
      }
      const recentMessages = history
        .filter((m) => m.role === 'user' || m.role === 'assistant')
        .slice(-12)
        .map((m) => ({ role: m.role, content: m.text }));

      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${settings.openaiApiKey.trim()}`,
        },
        body: JSON.stringify({
          model: settings.openaiModel || 'gpt-4o-mini',
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemInstruction },
            ...recentMessages,
            { role: 'user', content: userText },
          ],
          temperature: 0.8,
        }),
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        throw new Error(`OpenAI API error (${res.status}): ${errBody.slice(0, 140)}`);
      }
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = data.choices?.[0]?.message?.content ?? '';
      return parseEmotionJson(content, validCodes);
    }

    if (settings.aiProvider === 'anthropic') {
      if (!settings.anthropicApiKey.trim()) {
        throw new Error('Anthropic API key is missing. Add it in Settings or switch to Demo mode.');
      }
      const recentMessages = history
        .filter((m) => m.role === 'user' || m.role === 'assistant')
        .slice(-12)
        .map((m) => ({ role: m.role, content: m.text }));

      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': settings.anthropicApiKey.trim(),
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({
          model: settings.anthropicModel || 'claude-sonnet-4-20250514',
          max_tokens: 400,
          system: systemInstruction,
          messages: [...recentMessages, { role: 'user', content: userText }],
        }),
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        throw new Error(`Anthropic API error (${res.status}): ${errBody.slice(0, 140)}`);
      }
      const data = (await res.json()) as {
        content?: Array<{ type?: string; text?: string }>;
      };
      const textBlock = data.content?.find((c) => c.type === 'text')?.text ?? '';
      return parseEmotionJson(textBlock, validCodes);
    }

    return generateDemoResponse(userText, expressions);
  }
}
