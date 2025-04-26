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

export async function generateHomeworkText(input: GenerateHomeworkTextInput): Promise<GenerateHomeworkTextOutput> {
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

// Retry mechanism with exponential backoff
async function withRetry<T>(
  fn: () => Promise<T>,
  retries = 3,
  delay = 1000
): Promise<T> {
  try {
    return await fn();
  } catch (error: any) {
    if (retries > 0 && error?.message?.includes('Too Many Requests')) {
      console.warn(`Rate limit exceeded. Retrying in ${delay}ms...`);
      await new Promise(resolve => setTimeout(resolve, delay));
      return withRetry(fn, retries - 1, delay * 2); // Exponential backoff
    }
    throw error;
  }
}


const generateHomeworkTextFlow = ai.defineFlow<
  typeof GenerateHomeworkTextInputSchema,
  typeof GenerateHomeworkTextOutputSchema
>(  {
    name: 'generateHomeworkTextFlow',
    inputSchema: GenerateHomeworkTextInputSchema,
    outputSchema: GenerateHomeworkTextOutputSchema,
  },
  async input => {
    // Wrap the prompt call with the retry mechanism
    try {
      const {output} = await withRetry(() => prompt(input));
      return output!;
    } catch (error) {
      console.error('Error generating homework text after multiple retries:', error);
      throw error;
    }
  }
);
