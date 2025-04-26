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

const generateHomeworkTextFlow = ai.defineFlow<
  typeof GenerateHomeworkTextInputSchema,
  typeof GenerateHomeworkTextOutputSchema
>(  {
    name: 'generateHomeworkTextFlow',
    inputSchema: GenerateHomeworkTextInputSchema,
    outputSchema: GenerateHomeworkTextOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
