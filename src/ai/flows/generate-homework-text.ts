
'use server';

/**
 * @fileOverview A homework text generation AI agent.
 *
 * - generateHomeworkText - A function that handles the homework text generation process.
 * - GenerateHomeworkTextInput - The input type for the generateHomeworkText function.
 * - GenerateHomeworkTextOutput - The return type for the generateHomeworkText function.
 * - generateHomeworkTextPrompt - The Genkit prompt object definition.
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

// Define the prompt first and export it
export const generateHomeworkTextPrompt = ai.definePrompt({
  name: 'generateHomeworkTextPrompt',
  model: 'googleai/gemini-2.0-flash', // Ensure model is defined here if using directly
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


// Function using the non-streaming flow (kept for potential internal use or specific scenarios)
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

// Define the flow after the prompt (non-streaming version)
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
      // Use the non-streaming `generate` method here
      const result = await withRetry(async () => {
        const response = await ai.generate({
            prompt: { prompt: input.prompt }, // Pass input correctly
            model: generateHomeworkTextPrompt.model,
            config: generateHomeworkTextPrompt.config,
            // output: { schema: GenerateHomeworkTextOutputSchema } // Optional: guide output format
            // TODO: Ensure the prompt template defined in generateHomeworkTextPrompt is used.
            // If ai.generate doesn't automatically use it, we might need to construct the full prompt string manually.
            // Example: Manually applying prompt (if needed)
            // const fullPrompt = `You are an expert... \n\nPrompt: ${input.prompt}`;
            // const response = await ai.generate({ prompt: fullPrompt, model: ..., config: ... });
        });
        return response; // Assuming generate returns the full response object
      });


      if (result && result.output) {
         // Assuming the output structure matches GenerateHomeworkTextOutputSchema
         // You might need to adapt this based on the actual structure of result.output
         // For example, if output is just the text string:
         // return { generatedText: result.output as string };
         // If output is an object matching the schema:
         return result.output as GenerateHomeworkTextOutput;

      } else {
         console.error('Failed to generate homework text after retries or received null/invalid output.');
         // Provide a specific error message in the output
         return { generatedText: 'Sorry I could not generate a response due to an error. Please try again later.' };
      }
    } catch (error) {
      console.error('Unexpected error in generateHomeworkTextFlow:', error);
      // Return a default object with an error message for unexpected errors
      return { generatedText: 'An unexpected error occurred while generating the text.' };
    }
  }
);
