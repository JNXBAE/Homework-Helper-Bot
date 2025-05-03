
'use server';

import { generateHomeworkTextPrompt } from '@/ai/flows/generate-homework-text'; // Assuming prompt is exported
import { GoogleGenerativeAIError } from '@google/generative-ai';
// Removed incorrect import: import { streamText } from 'genkit/ai';
import { ai } from '@/ai/ai-instance'; // Import the configured ai instance
import type { GenerateHomeworkTextInput } from '@/ai/flows/generate-homework-text'; // Import input type
import type { MessageData } from 'genkit'; // Import MessageData type

// Helper to transform Genkit stream chunk to string (adapt based on actual chunk structure)
function transformChunkToString(chunk: any): string | null {
   // Adjust this based on the actual structure of chunks from ai.generateStream
   // Check common properties like text, content, output etc.
   if (typeof chunk?.output === 'string') {
       return chunk.output;
   }
   // Check for the standard Genkit 1.x streaming structure
   if (chunk?.content?.[0]?.text) {
       return chunk.content[0].text;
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
     // Manually construct the prompt string from the template
     // This avoids potential issues with how Genkit internally handles prompt objects in streaming
     const promptTemplate = `You are an expert homework assistant. Generate text based on the prompt entered by the user. Format the response using headings (prefixed with '# '), bullet points (prefixed with '- '), and short sentences. Break down answers into steps with clear structure and examples where applicable. Use visual spacing and bold important words for readability. Do not include commas in the response.

Prompt: {{{prompt}}}`;
     const fullPromptText = promptTemplate.replace('{{{prompt}}}', promptText); // Simple replacement

     // Construct the messages array manually
     const messages: MessageData[] = [
       {
         role: 'user',
         content: [{ text: fullPromptText }], // Ensure content is [{ text: "..." }]
       },
     ];


     // Use ai.generateStream with manually constructed messages
     const {stream, response} = ai.generateStream({
        // @ts-ignore - Ensure the model name from the prompt object is valid and passed correctly
        model: ai.getModel(generateHomeworkTextPrompt.model!), // Get model from prompt definition
        messages: messages, // Pass the constructed messages array
        config: generateHomeworkTextPrompt.config, // Get config from prompt definition
     });


    // Adapt the Genkit stream to a standard ReadableStream
    const readableStream = new ReadableStream<string>({
        async start(controller) {
            const encoder = new TextEncoder();
            try {
                // Iterate over the stream using Genkit's syntax
                for await (const chunk of stream) {
                    // Transform the chunk to string based on its structure
                    const textContent = transformChunkToString(chunk);
                    if (textContent !== null) { // Check for null before enqueueing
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
            // Extracting details might require adapting based on actual error structure string
            const detailsMatch = error.message.match(/(\{.+\})/);
            if (detailsMatch && detailsMatch[1]) {
                const errorDetails = JSON.parse(detailsMatch[1]); // Parse the JSON part
                 // Navigate through potential structures to find retryDelay
                const retryInfo = errorDetails?.error?.details?.find((d: any) => d['@type'] === 'type.googleapis.com/google.rpc.RetryInfo');
                 if (retryInfo?.retryDelay?.seconds) {
                    retryDelayMessage = ` Please try again in ${retryInfo.retryDelay.seconds}s.`;
                 } else if (error.message.includes('retryDelay')) { // Fallback regex search in message
                    const delayMatch = error.message.match(/retryDelay":"(\d+s)"/);
                     if (delayMatch && delayMatch[1]) {
                         retryDelayMessage = ` Please try again in ${delayMatch[1]}.`;
                     }
                 }
            }

        } catch (e) { console.warn("Could not parse retry delay from error:", e); }

       throw new Error(`Rate limit exceeded.${retryDelayMessage} Please check your plan and billing details.`);
    }
    // Handle potential network errors during the initial call
    if (error instanceof Error && (error.message.includes('Failed to fetch') || error.message.includes('NetworkError'))) {
         throw new Error('Network error: Unable to connect to the AI service. Please check your connection.');
     }

     // Handle specific Genkit schema validation errors
     if (error instanceof Error && error.name === 'GenkitError' && error.message.includes('INVALID_ARGUMENT') && error.message.includes('Schema validation failed')) {
        console.error("Genkit Schema Validation Error:", error.message);
        throw new Error(`AI request failed due to invalid data format. Details: ${error.message}`);
     }

     // General error handling
     if (error instanceof Error) {
       throw new Error(`Failed to start streaming response: ${error.message}`);
     } else {
       throw new Error('An unknown error occurred while streaming the response.');
     }
  }
}
