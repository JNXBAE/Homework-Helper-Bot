'use server';

/**
 * @fileOverview Suggests related search terms based on past homework prompts.
 *
 * - suggestSearchTerms - A function that suggests related search terms based on past homework prompts.
 * - SuggestSearchTermsInput - The input type for the suggestSearchTerms function.
 * - SuggestSearchTermsOutput - The return type for the suggestSearchTerms function.
 */

import {ai} from '@/ai/ai-instance';
import {z} from 'genkit';

const SuggestSearchTermsInputSchema = z.object({
  chatHistory: z
    .array(z.string())
    .describe('The past chat history of homework prompts.'),
});
export type SuggestSearchTermsInput = z.infer<typeof SuggestSearchTermsInputSchema>;

const SuggestSearchTermsOutputSchema = z.object({
  suggestedSearchTerms: z
    .array(z.string())
    .describe('The suggested search terms based on the chat history.'),
});
export type SuggestSearchTermsOutput = z.infer<typeof SuggestSearchTermsOutputSchema>;

export async function suggestSearchTerms(input: SuggestSearchTermsInput): Promise<SuggestSearchTermsOutput> {
  return suggestSearchTermsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'suggestSearchTermsPrompt',
  input: {
    schema: z.object({
      chatHistory: z
        .array(z.string())
        .describe('The past chat history of homework prompts.'),
    }),
  },
  output: {
    schema: z.object({
      suggestedSearchTerms: z
        .array(z.string())
        .describe('The suggested search terms based on the chat history.'),
    }),
  },
  prompt: `You are an AI assistant designed to suggest related search terms based on a student's past homework prompts.

  Given the following chat history of homework prompts, suggest search terms that the student might find helpful for further research:

  Chat History:
  {{#each chatHistory}}
  - {{{this}}}
  {{/each}}

  Suggested Search Terms:`,
});

const suggestSearchTermsFlow = ai.defineFlow<
  typeof SuggestSearchTermsInputSchema,
  typeof SuggestSearchTermsOutputSchema
>(
  {
    name: 'suggestSearchTermsFlow',
    inputSchema: SuggestSearchTermsInputSchema,
    outputSchema: SuggestSearchTermsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);

