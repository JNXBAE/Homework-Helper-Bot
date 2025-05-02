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
  prompt: `You are an expert homework assistant. Generate text based on the prompt entered by the user. Format the response using headings (prefixed with '# '), bullet points (prefixed with '- '), and short sentences. Break down answers into steps with clear structure and examples where applicable. Use visual spacing and bold important words for readability. Do not include commas in the response.

Prompt: {{{prompt}}}`,
});


// Define the flow after the prompt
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
      const result = await withRetry(() => prompt(input));
      if (result && result.output) {
        return result.output;
      } else {
         console.error('Failed to generate homework text after retries or received null output.');
         // Provide a specific error message in the output
         return { generatedText: 'Sorry, I could not generate a response due to an error. Please try again later.' };
      }
    } catch (error) {
      console.error('Unexpected error in generateHomeworkTextFlow:', error);
      // Return a default object with an error message for unexpected errors
      return { generatedText: 'An unexpected error occurred while generating the text.' };
    }
  }
);
