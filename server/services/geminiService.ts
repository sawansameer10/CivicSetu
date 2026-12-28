import { GoogleGenAI } from '@google/genai';
import {
  CATEGORY_DEPARTMENT_MAP,
  classifyComplaintRuleBased,
} from '../../src/utils/civicLogic.ts';
import type {
  AiClassification,
  ComplaintPriority,
  ComplaintRecord,
  IssueCategory,
} from '../../src/types/civic.ts';
import { ISSUE_CATEGORIES } from '../../src/types/civic.ts';

const aiClient = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

function getClient(): GoogleGenAI | null {
  if (aiClient) return aiClient;
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export async function analyzeComplaintWithAI(input: {
  title: string;
  description: string;
  area?: string;
  existingComplaints: ComplaintRecord[];
}): Promise<AiClassification> {
  const { title, description, area, existingComplaints } = input;
  const fallback = classifyComplaintRuleBased(title, description, existingComplaints, area);
  const ai = getClient();

  if (!ai) {
    return fallback;
  }

  try {
    const candidateSnippet = existingComplaints
      .slice(0, 12)
      .map((c) => `${c.complaintId}: ${c.title} (${c.area}, ${c.status})`)
      .join('\n');

    const geminiPromise = ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are a municipal civic grievance triage assistant for CivicSetu. Analyze citizen reports accurately and conservatively. Never auto-reject genuine complaints; only flag suspicious or spam reports for human staff review.',
      input: `Analyze this civic issue report and classify it.
Title: ${title}
Description: ${description}
Area: ${area || 'Unspecified'}

Recent existing complaints (check for potential duplicates):
${candidateSnippet || 'None'}`,
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            suggestedCategory: {
              type: 'string',
              enum: ISSUE_CATEGORIES,
            },
            suggestedPriority: {
              type: 'string',
              enum: ['Low', 'Medium', 'High', 'Urgent'],
            },
            spamLikelihood: {
              type: 'string',
              enum: ['low', 'medium', 'high'],
            },
            spamReason: { type: 'string' },
            duplicateCandidateIds: {
              type: 'array',
              items: { type: 'string' },
            },
            summary: { type: 'string' },
            confidence: { type: 'number' },
          },
          required: [
            'suggestedCategory',
            'suggestedPriority',
            'spamLikelihood',
            'spamReason',
            'duplicateCandidateIds',
            'summary',
            'confidence',
          ],
        },
      },
    });

    const interaction = await Promise.race([
      geminiPromise,
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Gemini request timed out after 6s')), 6000)
      ),
    ]);

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      return fallback;
    }

    const parsed = JSON.parse(rawText) as {
      suggestedCategory: IssueCategory;
      suggestedPriority: ComplaintPriority;
      spamLikelihood: 'low' | 'medium' | 'high';
      spamReason: string;
      duplicateCandidateIds: string[];
      summary: string;
      confidence: number;
    };

    const validCategory = ISSUE_CATEGORIES.includes(parsed.suggestedCategory)
      ? parsed.suggestedCategory
      : fallback.suggestedCategory;

    const validPriority: ComplaintPriority = ['Low', 'Medium', 'High', 'Urgent'].includes(
      parsed.suggestedPriority
    )
      ? parsed.suggestedPriority
      : fallback.suggestedPriority;

    const duplicates = Array.isArray(parsed.duplicateCandidateIds)
      ? parsed.duplicateCandidateIds.filter((id) => typeof id === 'string').slice(0, 3)
      : fallback.duplicateCandidateIds;

    return {
      suggestedCategory: validCategory,
      suggestedDepartment: CATEGORY_DEPARTMENT_MAP[validCategory],
      suggestedPriority: validPriority,
      spamLikelihood: ['low', 'medium', 'high'].includes(parsed.spamLikelihood)
        ? parsed.spamLikelihood
        : 'low',
      spamReason: String(parsed.spamReason || fallback.spamReason),
      duplicateWarning: duplicates.length > 0,
      duplicateCandidateIds: duplicates,
      summary: String(parsed.summary || fallback.summary),
      confidence: Math.max(0.1, Math.min(1, Number(parsed.confidence) || 0.85)),
      source: 'gemini',
      analyzedAt: new Date().toISOString(),
    };
  } catch (err) {
    console.warn(
      'Gemini classification unavailable, using rule-based fallback:',
      err instanceof Error ? err.message : err
    );
    return fallback;
  }
}
