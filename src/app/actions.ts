
'use server';

import { generateHomeworkTextPrompt } from '@/ai/flows/generate-homework-text'; // Assuming prompt is exported
import { GoogleGenerativeAIError } from '@google/generative-ai';
// Removed incorrect import: import { streamText } from 'genkit/ai';
import { ai } from '@/ai/ai-instance'; // Import the configured ai instance
import type { GenerateHomeworkTextInput } from '@/ai/flows/generate-homework-text'; // Import input type

// Helper to transform Genkit stream chunk to string (adapt based on actual chunk structure)
function transformChunkToString(chunk: any): string | null {
   // Adjust this based on the actual structure of chunks from ai.generateStream
   // Check common properties like text, content, output etc.
   if (typeof chunk?.output === 'string') {
       return chunk.output;
   }
   if (Array.isArray(chunk?.output?.content) && chunk.output.content[0]?.text) {
     return chunk.output.content[0].text;
   }
   if (chunk?.text) { // Fallback based on previous example, adjust if needed
       return chunk.text;
   }
    // Add more checks if the structure is different
    console.warn("Unrecognized stream chunk structure:", chunk);
    return null;
}


export async function streamHomeworkTextAction(
  promptText: string
): Promise<ReadableStream<string>> {
  if (!promptText) {
    throw new Error('Prompt text cannot be empty.');
  }

  try {
     // Use ai.generateStream with the imported prompt object
     // Note: This bypasses the flow's retry logic for simplicity in streaming.
     // A more robust solution might involve a custom streaming flow or handling retries client-side/wrapper.

     const promptInput: GenerateHomeworkTextInput = { prompt: promptText };

     // Use ai.generateStream instead of streamText
     const {stream, response} = ai.generateStream({
       prompt: generateHomeworkTextPrompt, // Pass the defined prompt object
       input: promptInput, // Pass the input matching the prompt's input schema
       // Model and config are usually part of the prompt definition,
       // but can be overridden here if needed:
       // model: generateHomeworkTextPrompt.model,
       // config: generateHomeworkTextPrompt.config,
       // Streaming doesn't typically use the output schema directly for guidance during generation,
       // but the prompt's instructions guide the model.
     });


    // Adapt the Genkit stream to a standard ReadableStream
    const readableStream = new ReadableStream<string>({
        async start(controller) {
            const encoder = new TextEncoder();
            try {
                for await (const chunk of stream) {
                    // Transform the chunk to string based on its structure
                    const textContent = transformChunkToString(chunk);
                    if (textContent) {
                       controller.enqueue(textContent);
                    }
                }
                // Await the final response object after the stream finishes (optional, but good practice)
                await response;
                controller.close();
            } catch (error) {
                console.error("Streaming error:", error);
                controller.error(error);
                 try {
                    // Await the response even in case of stream error to potentially get error details
                    await response;
                } catch (responseError) {
                    console.error("Error fetching final stream response:", responseError);
                }
            }
        }
    });


    return readableStream;

  } catch (error) {
    console.error('[streamHomeworkTextAction Error]:', error);
    // Handle specific errors like rate limiting if possible
     // Check error type and message for Google specific rate limit error
    if (error instanceof GoogleGenerativeAIError && error.message.includes('429') && error.message.includes('Too Many Requests')) {
        // Try to extract retry delay if available in the error details (structure might vary)
        let retryDelayMessage = '';
        try {
            const errorDetails = JSON.parse(error.message.substring(error.message.indexOf('[') + 1, error.message.lastIndexOf(']')));
            const retryInfo = errorDetails.find((d: any) => d['@type'] === 'type.googleapis.com/google.rpc.RetryInfo');
            if (retryInfo?.retryDelay) {
                retryDelayMessage = ` Please try again in ${retryInfo.retryDelay}.`;
            }
        } catch (e) { /* Ignore parsing errors */ }

       throw new Error(`Rate limit exceeded.${retryDelayMessage} Please check your plan and billing details.`);
    }
    // Handle potential network errors during the initial call
    if (error instanceof Error && (error.message.includes('Failed to fetch') || error.message.includes('NetworkError'))) {
         throw new Error('Network error: Unable to connect to the AI service. Please check your connection.');
     }
     // General error handling
     if (error instanceof Error) {
       throw new Error(`Failed to start streaming response: ${error.message}`);
     } else {
       throw new Error('An unknown error occurred while streaming the response.');
     }
  }
}
