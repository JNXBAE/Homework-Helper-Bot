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

export async function suggestSearchTerms(input: SuggestSearchTermsInput): Promise<SuggestSearchTermsOutput | null> {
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

// Retry mechanism with exponential backoff and specific error checking
async function withRetry<T>(
  fn: () => Promise<T>,
  retries = 3,
  delay = 1000
): Promise<T | null> {
  try {
    return await fn();
  } catch (error: any) {
    // Check specifically for GoogleGenerativeAI's Too Many Requests error or network errors
    if (
      retries > 0 &&
      (error?.message?.includes('Too Many Requests') &&
        error?.message?.includes('GoogleGenerativeAI')) ||
      error?.message?.includes('Failed to fetch')
    ) {
      console.warn(
        `Rate limit exceeded or network error. Retrying in ${delay}ms... Attempts left: ${retries}`
      );
      await new Promise(resolve => setTimeout(resolve, delay));
      return withRetry(fn, retries - 1, delay * 2); // Exponential backoff
    }
    console.error('Error during retry:', error);
    return null; // Return null on final retry failure
  }
}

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
    try {
      // Wrap the prompt call with the retry mechanism
      const {output} = await withRetry(() => prompt(input));
      return output ? output : { suggestedSearchTerms: [] };
    } catch (error) {
      console.error('Error generating suggested search terms after multiple retries:', error);
      // Return an empty array of suggestions in case of a persistent error
      return { suggestedSearchTerms: [] };
    }
  }
);
