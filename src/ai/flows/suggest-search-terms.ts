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
  // Avoid calling the flow if chat history is empty or too short
  if (!input.chatHistory || input.chatHistory.length === 0) {
     return { suggestedSearchTerms: [] };
  }
  return suggestSearchTermsFlow(input);
}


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
    return null; // Return null on final retry failure or unhandled error
  }
}

// Define the prompt first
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
        .max(5) // Limit suggestions
        .describe('Up to 5 relevant suggested search terms based on the chat history.'),
    }),
  },
  prompt: `You are an AI assistant designed to suggest related search terms based on a student's past homework prompts.

  Given the following chat history of homework prompts, suggest 3-5 concise search terms (1-3 words each) that the student might find helpful for further research. Focus on keywords and core concepts.

  Chat History:
  {{#each chatHistory}}
  - {{{this}}}
  {{/each}}

  Suggested Search Terms:`,
});


// Define the flow after the prompt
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
     // Avoid calling the AI if chat history is empty or too short
    if (!input.chatHistory || input.chatHistory.length === 0) {
      return { suggestedSearchTerms: [] };
    }
    try {
      // Wrap the prompt call with the retry mechanism
      const result = await withRetry(() => prompt(input));

       if (result && result.output) {
         // Ensure the output format is correct, default to empty array if not
         return {
           suggestedSearchTerms: Array.isArray(result.output.suggestedSearchTerms)
             ? result.output.suggestedSearchTerms.slice(0, 5) // Ensure limit
             : [],
         };
      } else {
        console.error('Failed to generate suggested search terms after retries or received null output.');
        return { suggestedSearchTerms: [] }; // Return empty array on failure
      }
    } catch (error) {
      console.error('Unexpected error in suggestSearchTermsFlow:', error);
      // Return an empty array of suggestions in case of any unexpected error
      return { suggestedSearchTerms: [] };
    }
  }
);
