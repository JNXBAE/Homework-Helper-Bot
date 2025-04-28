'use server';

/**
 * @fileOverview A homework text generation AI agent.
 *
 * - generateHomeworkText - A function that handles the homework text generation process.
 * - GenerateHomeworkTextInput - The input type for the generateHomeworkText function.
 * - GenerateHomeworkTextOutput - The return type for the generateHomeworkText function.
 */

import {ai} from '@/ai/ai-instance';
import {z} from 'genkit';

const GenerateHomeworkTextInputSchema = z.object({
  prompt: z.string().describe('The homework prompt entered by the user.'),
});
export type GenerateHomeworkTextInput = z.infer<typeof GenerateHomeworkTextInputSchema>;

const GenerateHomeworkTextOutputSchema = z.object({
  generatedText: z.string().describe('The generated text based on the prompt.'),
});
export type GenerateHomeworkTextOutput = z.infer<typeof GenerateHomeworkTextOutputSchema>;

export async function generateHomeworkText(input: GenerateHomeworkTextInput): Promise<GenerateHomeworkTextOutput | null> {
  return generateHomeworkTextFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generateHomeworkTextPrompt',
  input: {
    schema: z.object({
      prompt: z.string().describe('The homework prompt entered by the user.'),
    }),
  },
  output: {
    schema: z.object({
      generatedText: z.string().describe('The generated text based on the prompt.'),
    }),
  },
  prompt: `You are an expert homework assistant. Generate text based on the prompt entered by the user.

Prompt: {{{prompt}}}`,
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

const generateHomeworkTextFlow = ai.defineFlow<
  typeof GenerateHomeworkTextInputSchema,
  typeof GenerateHomeworkTextOutputSchema
>(
  {
    name: 'generateHomeworkTextFlow',
    inputSchema: GenerateHomeworkTextInputSchema,
    outputSchema: GenerateHomeworkTextOutputSchema,
  },
  async input => {
    try {
      // Wrap the prompt call with the retry mechanism
      const {output} = await withRetry(() => prompt(input));
      return output ? output : { generatedText: 'An error occurred while generating the text.' };
    } catch (error) {
      console.error('Error generating homework text after multiple retries:', error);
      // Return a default object with an error message
      return { generatedText: 'An error occurred while generating the text.' };
    }
  }
);
