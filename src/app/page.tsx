'use client';

import {useState, useEffect, useRef, useCallback} from 'react';
import {PromptInput} from '@/components/prompt-input';
import {Avatar, AvatarFallback, AvatarImage} from '@/components/ui/avatar';
import {ScrollArea} from '@/components/ui/scroll-area';
// Import the streaming action instead of the non-streaming flow
import { streamHomeworkTextAction } from '@/app/actions';
import {suggestSearchTerms} from '@/ai/flows/suggest-search-terms';
import {Badge} from '@/components/ui/badge';
import {Card, CardContent} from '@/components/ui/card';
import {Bot, User, Lightbulb, Book, Search, Loader2, Download, FileText, Image as ImageIcon, NotebookPen} from 'lucide-react'; // Updated icons + NotebookPen
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuPortal,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { format } from 'date-fns'; // For formatting date

// Updated Avatars for the new theme
const USER_AVATAR_URL = 'https://picsum.photos/seed/user_gold_person_v2/48/48'; // Unique user avatar
const BOT_AVATAR_URL = 'https://picsum.photos/seed/bot_golden_v3/48/48'; // Unique bot avatar

interface Message {
  id: string;
  text: string;
  sender: 'user' | 'bot';
  error?: boolean;
  isStreaming?: boolean; // Flag to indicate streaming in progress
}

// Define handwriting styles using standard jsPDF fonts
const handwritingStyles = [
  { name: 'Neat', font: 'helvetica', style: 'normal' },
  { name: 'Cursive-Like', font: 'times', style: 'italic' }, // Simulate cursive with Times Italic
  { name: 'Blocky', font: 'courier', style: 'normal' }, // Courier for blocky
  { name: 'Bold', font: 'helvetica', style: 'bold' }, // Standard bold
];
type HandwritingStyle = typeof handwritingStyles[number];

// Function to format bot messages, removing commas and applying basic styling
const formatBotMessage = (text: string): React.ReactNode[] => {
  // Remove all commas from the text
  const textWithoutCommas = text.replace(/,/g, '');

  const sections = textWithoutCommas.split('\n\n');
  return sections.map((section, index) => {
    // Handle headings (lines starting with #)
    if (section.startsWith('# ')) {
      const headingText = section.substring(2);
      // Use a consistent heading level like h3 for semantic structure within the chat context
      return <h3 key={`heading-${index}`} className="text-base font-semibold my-2 text-accent">{headingText}</h3>;
    }
    // Handle bold text enclosed in **
    const boldRegex = /\*\*(.*?)\*\*/g;
    const parts = section.split(boldRegex);

    const processPart = (part: string, isBold: boolean, partIndex: number) => {
       if (isBold) {
        return <strong key={`bold-${index}-${partIndex}`} className="font-semibold">{part}</strong>;
      } else {
        // Handle bullet points (lines starting with -) within non-bold parts
        const lines = part.split('\n').map(line => line.trim());
        const listItems = lines.filter(line => line.startsWith('- '));

        if (listItems.length > 0 && listItems.length === lines.filter(l => l.length > 0).length) {
          // If all non-empty lines are list items, render as a list
          return (
            <ul key={`list-${index}-${partIndex}`} className="list-disc list-inside my-1 space-y-0.5 pl-2">
              {listItems.map((item, itemIndex) => (
                <li key={`list-item-${index}-${partIndex}-${itemIndex}`}>{item.substring(item.indexOf('- ') + 2)}</li>
              ))}
            </ul>
          );
        } else {
           // Standard paragraph text or mixed content - render line by line with breaks
           // Filter out empty lines that might result from splitting
           return part.split('\n').filter(line => line.trim().length > 0).map((line, lineIndex) => (
             <span key={`span-line-${index}-${partIndex}-${lineIndex}`} className="block my-0.5">{line}</span>
           ));
        }
      }
    };

    // Combine parts back into a paragraph or keep sections separate
    const elements = parts.map((part, partIndex) => processPart(part, partIndex % 2 !== 0, partIndex)).flat(); // Use flat to handle arrays returned by line splitting

    // Check if the original section was just a list
     if (!section.startsWith('# ') && elements.length === 1 && typeof elements[0] !== 'string' && (elements[0] as React.ReactElement)?.type === 'ul') {
        return elements[0]; // Return the list directly
    } else if (!section.startsWith('# ')) {
        // Wrap combined elements in a paragraph, ensuring proper spacing
        // Use prose class here for consistent styling if applicable, or simple div/p
        return <div key={`paragraph-${index}`} className="my-1">{elements}</div>;
    }
    // Return null for headings as they are handled above
    return null;

  }).filter(node => node !== null); // Filter out null entries (like handled headings)
};


export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const scrollAreaViewportRef = useRef<HTMLDivElement>(null); // Ref for the viewport
  const chatContainerRef = useRef<HTMLDivElement>(null); // Ref for the chat content container
  const [suggestedTerms, setSuggestedTerms] = useState<string[]>([]);
  const [currentPrompt, setCurrentPrompt] = useState<string>('');
  const [isExporting, setIsExporting] = useState(false);
  const scrollDummyRef = useRef<HTMLDivElement>(null); // Ref for the dummy div

  useEffect(() => {
    scrollToBottom();
  }, [messages]); // Trigger scroll on any message change

  const scrollToBottom = () => {
     // Use the dummy div for scrolling
     scrollDummyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
   };

   const handleGenerateText = async (text: string) => {
    if (text.trim().length === 0 || isLoading) return; // Prevent empty/concurrent submissions

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      text: text,
      sender: 'user',
    };

    setMessages(prevMessages => [...prevMessages, userMessage]);
    setIsLoading(true);
    setCurrentPrompt(''); // Clear input field immediately
    setSuggestedTerms([]);

    // Create an initial bot message placeholder for streaming
    const botMessageId = `bot-${Date.now()}`;
    const initialBotMessage: Message = {
        id: botMessageId,
        text: '', // Start empty
        sender: 'bot',
        isStreaming: true, // Mark as streaming
    };
    setMessages(prevMessages => [...prevMessages, initialBotMessage]);

    try {
        const stream = await streamHomeworkTextAction(text);
        const reader = stream.getReader();
        let accumulatedText = '';

        // eslint-disable-next-line no-constant-condition
        while (true) {
            const { done, value } = await reader.read();
            if (done) {
                // Streaming finished successfully
                setMessages(prevMessages =>
                    prevMessages.map(msg =>
                        msg.id === botMessageId ? { ...msg, text: accumulatedText, isStreaming: false } : msg
                    )
                );
                setIsLoading(false); // Stop loading indicator after stream ends

                // --- Fetch suggestions AFTER successful streaming ---
                 const finalBotMessage: Message = { id: botMessageId, text: accumulatedText, sender: 'bot' }; // Construct final message for history
                 const chatHistory = [...messages.filter(m => m.id !== botMessageId), userMessage, finalBotMessage]
                     .filter(m => !m.error)
                     .map(m => m.text);

                 if (chatHistory.length > 0) {
                     fetchSuggestions(chatHistory); // Call suggestion fetching function
                 } else {
                      setSuggestedTerms([]);
                 }
                // --- End suggestion fetching ---

                break; // Exit the loop
            }

            // Since the stream provides strings, use the value directly
            const chunkText = value;
            if (chunkText) { // Ensure chunkText is not empty or undefined
                accumulatedText += chunkText;

                // Update the specific bot message in the state with the new text
                setMessages(prevMessages =>
                    prevMessages.map(msg =>
                        msg.id === botMessageId ? { ...msg, text: accumulatedText } : msg
                    )
                );

                // Scroll to bottom as content streams in
                scrollToBottom();
            }
        }

    } catch (error: any) {
        console.error('Error streaming text:', error);
        const errorMessage = error instanceof Error ? error.message : 'An unexpected error occurred during streaming.';
        // Update the bot message to show the error
        setMessages(prevMessages =>
            prevMessages.map(msg =>
                msg.id === botMessageId
                    ? { ...msg, text: `Error: ${errorMessage}`, error: true, isStreaming: false }
                    : msg
            )
        );
         setIsLoading(false); // Ensure loading stops on error
         setSuggestedTerms([]); // Clear suggestions on error
    }
    // Note: setIsLoading(false) is now handled inside the success and error paths of the stream handling
  };

  // Separate function to fetch suggestions
  const fetchSuggestions = async (chatHistory: string[]) => {
     try {
          // Use withRetry for fetching suggestions as well
          const searchTermSuggestions = await suggestSearchTerms({
              chatHistory: chatHistory.slice(-5), // Limit history length
          });


          if (searchTermSuggestions && Array.isArray(searchTermSuggestions.suggestedSearchTerms)) {
               setSuggestedTerms(searchTermSuggestions.suggestedSearchTerms.slice(0, 5)); // Ensure limit and array type
          } else {
              console.warn('Failed to fetch suggestions or received invalid format.');
              setSuggestedTerms([]);
          }
      } catch (suggestionError) {
          console.error('Error fetching suggestions:', suggestionError);
          setSuggestedTerms([]);
      }
  };



  const handleInputChange = useCallback(
    async (text: string) => {
      setCurrentPrompt(text);

      // Debounced suggestions might be better here in a real app
      // For now, fetch suggestions only if the user is typing, not loading, and input is long enough
      if (text.trim().length > 3 && !isLoading) {
        try {
           const chatHistory = messages
            .filter(m => !m.error && !m.isStreaming) // Filter out errors and streaming messages
            .map(m => m.text);
          // Add current input to history for context
          const historyForSuggestions = [...chatHistory.slice(-4), text]; // Use recent history + current input

          fetchSuggestions(historyForSuggestions); // Call suggestion fetching function

        } catch (error: any) {
          // Don't log suggestion errors aggressively in console during typing
          // console.error('Error generating suggestions during input:', error);
          setSuggestedTerms([]); // Clear suggestions on error
        }
      } else {
        setSuggestedTerms([]); // Clear suggestions if input is short or loading
      }
    },
    // Omit messages from dependency array to avoid re-fetching suggestions on every stream update
    // Only re-fetch when isLoading state changes (i.e., a new interaction starts/ends) or currentPrompt changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isLoading, currentPrompt]
  );

  const handleSuggestionClick = (term: string) => {
    setCurrentPrompt(term); // Set input field to suggestion
    handleGenerateText(term); // Immediately trigger generation
  };

  // --- Download/Share Functionality ---

  // Function to draw ruled lines and margin on a PDF page
  const drawPageLayout = (pdf: jsPDF, startY: number, endY: number, margin: number, leftMarginX: number, ruleSpacing: number) => {
    // Draw vertical margin line
    pdf.setDrawColor(255, 0, 0); // Red color for margin line
    pdf.setLineWidth(0.5);
    pdf.line(leftMarginX, startY, leftMarginX, endY);

    // Draw horizontal rule lines
    pdf.setDrawColor(180, 180, 220); // Light blue for ruled lines
    pdf.setLineWidth(0.2);
    for (let y = startY + ruleSpacing; y < endY; y += ruleSpacing) {
        pdf.line(margin, y, pdf.internal.pageSize.getWidth() - margin, y);
    }
     pdf.setDrawColor(0, 0, 0); // Reset draw color
  };

  // Updated PDF export function for "handwritten notes"
  const exportHandwrittenPdf = async (selectedStyle: HandwritingStyle) => {
    if (messages.length === 0) {
      console.warn('No messages to export.');
      return;
    }
    setIsExporting(true);

    try {
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      // Use selected standard font and style
      pdf.setFont(selectedStyle.font, selectedStyle.style);

      // --- A4 Layout & Styling ---
      const pageWidth = pdf.internal.pageSize.getWidth(); // Approx 210mm
      const pageHeight = pdf.internal.pageSize.getHeight(); // Approx 297mm
      const margin = 15; // Top/Bottom/Right margin in mm
      const leftMarginLineX = margin + 10; // Position of the red vertical margin line
      const contentMargin = leftMarginLineX + 5; // Left margin for the actual text content
      const maxLineWidth = pageWidth - contentMargin - margin; // Max width for text
      const lineHeight = 8; // Line height for readability
      const ruleSpacing = lineHeight; // Space between ruled lines
      const fontSize = 11; // Base font size
      const headerFontSize = 14;
      const subHeaderFontSize = 10;

      pdf.setFontSize(fontSize);

      // --- Initial Page Setup ---
      let currentPage = 1;
      let y = margin; // Start Y position

      // Draw initial page layout (lines, margin)
      drawPageLayout(pdf, margin, pageHeight - margin, margin, leftMarginLineX, ruleSpacing);

       // --- Header ---
       const subject = "Homework"; // Can be dynamic
       // Find the first user message to use as the title
       const firstUserMessage = messages.find(m => m.sender === 'user' && !m.error);
       const chapterTitle = firstUserMessage ? firstUserMessage.text.substring(0, 50) + (firstUserMessage.text.length > 50 ? '...' : '') : "Chat Conversation"; // Use first prompt as title (truncated)
       const dateStr = format(new Date(), 'MMMM d, yyyy');

       // Use a standard, readable font for the main header parts
       pdf.setFont('helvetica', 'bold');
       pdf.setFontSize(headerFontSize);
       pdf.setTextColor(0, 0, 0); // Black ink for header
       pdf.text(`Subject: ${subject}`, contentMargin, y + 5);

       pdf.setFont('helvetica', 'normal'); // Reset font style
       pdf.setFontSize(subHeaderFontSize);
       pdf.text(dateStr, pageWidth - margin - pdf.getTextWidth(dateStr), y + 5); // Date top-right

       // Add title below subject/date - maybe use the selected style here?
       pdf.setFont(selectedStyle.font, selectedStyle.style); // Apply selected style to title
       pdf.setFontSize(fontSize); // Reset to base font size
       pdf.setTextColor(0, 0, 0); // Black ink for title
       pdf.text(`Title: ${chapterTitle}`, contentMargin, y + 15);
       pdf.setFont(selectedStyle.font, selectedStyle.style); // Ensure selected style is active

      // --- Content ---
      y = margin + 25; // Adjust start Y after header content

      // Filter out streaming messages and errors for PDF export
      const messagesToExport = messages.filter(m => !m.isStreaming && !m.error);

      for (const message of messagesToExport) {
        // Clean text (minimal cleaning, keep structure)
        // Remove markdown formatting for simpler text representation
        let cleanText = message.text
          .replace(/#+\s?/g, '') // Remove markdown #
          .replace(/\*\*(.*?)\*\*/g, '$1') // Remove markdown **
          .replace(/-\s/g, ''); // Remove bullet points prefix for paragraph style

        // Prefix with Q: or A:
        const prefix = message.sender === 'user' ? 'Q: ' : 'A: ';
        cleanText = prefix + cleanText;

        // Split text into lines that fit the width
        const lines = pdf.splitTextToSize(cleanText, maxLineWidth);

        // Determine text color and font style based on sender (Q&A style)
        if (message.sender === 'user') {
          pdf.setTextColor(0, 0, 0); // Black ink for user (questions)
          // Use a slightly bolder style for questions if available, otherwise the selected style
          pdf.setFont(selectedStyle.font, selectedStyle.style === 'bold' ? 'bold' : 'bold'); // Force bold for user
        } else {
          pdf.setTextColor(0, 0, 200); // Blue ink for bot (answers)
          // Keep bot answers in the selected style
          pdf.setFont(selectedStyle.font, selectedStyle.style);
        }
         pdf.setFontSize(fontSize); // Ensure consistent font size

        // Add lines to PDF, handling page breaks
        lines.forEach((line: string) => {
          // Check if new line exceeds page height
          if (y + lineHeight > pageHeight - margin) {
            pdf.addPage();
            currentPage++;
            y = margin + 10; // Reset Y for new page (leave space for potential header repeat)
             // Redraw layout on new page
             drawPageLayout(pdf, margin, pageHeight - margin, margin, leftMarginLineX, ruleSpacing);
             // Optional: Repeat header/footer on new pages (e.g., just page number)
             // Add page number at the bottom
             pdf.setFont('helvetica', 'normal'); // Use standard font for page number
             pdf.setFontSize(subHeaderFontSize);
             pdf.setTextColor(150, 150, 150); // Grey for page number
             const pageNumText = `Page ${currentPage}`;
             pdf.text(pageNumText, pageWidth / 2 - pdf.getTextWidth(pageNumText) / 2, pageHeight - margin + 5);

             y = margin + 10; // Reset Y after potential header/footer
              // Reapply selected font after adding page/elements
              pdf.setFont(selectedStyle.font, selectedStyle.style);
              pdf.setFontSize(fontSize);
              // Reapply correct color based on last sender
              if (message.sender === 'user') {
                 pdf.setTextColor(0, 0, 0);
              } else {
                 pdf.setTextColor(0, 0, 200);
              }
          }
          pdf.text(line, contentMargin, y); // Use content margin
          y += lineHeight; // Move to the next line position
        });

        // Add a slightly larger gap between Q&A pairs
        y += lineHeight * 0.8; // Increased gap
         // Reset font style potentially needed if styles varied greatly
         pdf.setFont(selectedStyle.font, selectedStyle.style);
      }

      // Add page number to the first page footer (if only one page)
       if (currentPage === 1) {
         pdf.setFont('helvetica', 'normal');
         pdf.setFontSize(subHeaderFontSize);
         pdf.setTextColor(150, 150, 150);
         const pageNumText = `Page 1`;
         pdf.text(pageNumText, pageWidth / 2 - pdf.getTextWidth(pageNumText) / 2, pageHeight - margin + 5);
       }

      // Reset text color after loop
      pdf.setTextColor(0, 0, 0);

      // --- Save PDF ---
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `homework-helper-notes-${selectedStyle.name.toLowerCase()}-${timestamp}.pdf`;
      pdf.save(filename);

    } catch (error) {
      console.error("Error exporting notes PDF:", error);
      alert(`Failed to export notes PDF: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsExporting(false);
    }
  };


  const exportChat = async (format: 'pdf' | 'png') => {
     // Filter out streaming messages before exporting
     const messagesToExport = messages.filter(m => !m.isStreaming);
    if (!chatContainerRef.current || messagesToExport.length === 0 || typeof window === 'undefined') {
       console.warn('Chat container not found, no messages to export, or not in browser environment.');
      return;
    }
    setIsExporting(true);

    // Temporarily render only non-streaming messages for capture
    const originalMessages = [...messages];
    setMessages(messagesToExport);

    // Allow DOM to update before capturing
    await new Promise(resolve => setTimeout(resolve, 100));


    const elementToCapture = chatContainerRef.current;
    // Temporarily increase height to capture everything, handle potential overflow issues
    const originalStyle = {
        overflow: elementToCapture.style.overflow,
        height: elementToCapture.style.height,
        maxHeight: elementToCapture.style.maxHeight,
    };

    // Temporarily adjust styles for full capture - important for html2canvas
    elementToCapture.style.overflow = 'visible';
    elementToCapture.style.height = 'auto';
    elementToCapture.style.maxHeight = 'none';


    try {
        // Ensure background color is applied directly for capture consistency
        const computedStyle = window.getComputedStyle(document.body);
        const backgroundColor = computedStyle.backgroundColor || 'hsl(var(--background))'; // Use theme background

        const canvas = await html2canvas(elementToCapture, {
            scale: 2, // Increase scale for better resolution
            useCORS: true, // If using external images like avatars
            backgroundColor: backgroundColor, // Ensure capture has background
            scrollX: 0,
            scrollY: -window.scrollY, // Adjust scrollY to capture from the top of the element
            windowWidth: elementToCapture.scrollWidth,
            windowHeight: elementToCapture.scrollHeight, // Capture full scroll height
            logging: false, // Disable logging unless debugging
            onclone: (clonedDoc) => {
              // Reapply styles within the cloned document if needed
              const clonedChatContainer = clonedDoc.querySelector('[data-chat-container]');
              if (clonedChatContainer instanceof HTMLElement) {
                 clonedChatContainer.style.backgroundColor = backgroundColor;
                 // Ensure prose styles and text colors are applied correctly in the clone
                 clonedChatContainer.querySelectorAll('.prose').forEach(el => {
                     if (el instanceof HTMLElement) {
                         el.style.color = 'hsl(var(--foreground))'; // Reapply base text color
                     }
                 });
                  clonedChatContainer.querySelectorAll('[class*="text-"]').forEach(el => {
                    if(el instanceof HTMLElement) {
                       const computedColor = window.getComputedStyle(el).color;
                       el.style.color = computedColor; // Reapply computed text colors
                    }
                  });
                   clonedChatContainer.style.height = 'auto'; // Ensure height is auto in clone
                   clonedChatContainer.style.maxHeight = 'none';
                   clonedChatContainer.style.overflow = 'visible';

              }
            }
        });

        // Restore original styles after capture
        elementToCapture.style.overflow = originalStyle.overflow;
        elementToCapture.style.height = originalStyle.height;
        elementToCapture.style.maxHeight = originalStyle.maxHeight;

        // Restore original messages after capture
        setMessages(originalMessages);


        const imgData = canvas.toDataURL('image/png');
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const filename = `homework-helper-chat-${timestamp}`;

        if (format === 'png') {
            const link = document.createElement('a');
            link.download = `${filename}.png`;
            link.href = imgData;
            document.body.appendChild(link); // Append to body for Firefox compatibility
            link.click();
            document.body.removeChild(link); // Clean up
        } else if (format === 'pdf') {
             const pdf = new jsPDF({
                 orientation: canvas.width > canvas.height ? 'landscape' : 'portrait',
                 unit: 'px',
                 format: [canvas.width, canvas.height], // Use precise canvas dimensions
                 hotfixes: ['px_scaling'], // Addresses potential scaling issues
             });

             const pdfWidth = pdf.internal.pageSize.getWidth();
             const pdfHeight = pdf.internal.pageSize.getHeight();

             // Calculate scaling to fit the image within the PDF page
             let imgWidth = canvas.width;
             let imgHeight = canvas.height;
             const ratio = imgWidth / imgHeight;

             if (imgWidth > pdfWidth) {
                imgWidth = pdfWidth;
                imgHeight = imgWidth / ratio;
             }
             if (imgHeight > pdfHeight) {
                imgHeight = pdfHeight;
                imgWidth = imgHeight * ratio;
             }

             // Center the image on the page
             const x = (pdfWidth - imgWidth) / 2;
             const y = (pdfHeight - imgHeight) / 2;

             pdf.addImage(imgData, 'PNG', x, y, imgWidth, imgHeight);
             pdf.save(`${filename}.pdf`);
        }
    } catch (error) {
        console.error("Error exporting chat:", error);
         // Restore original styles and messages even on error
        if(elementToCapture) { // Check if element still exists
            elementToCapture.style.overflow = originalStyle.overflow;
            elementToCapture.style.height = originalStyle.height;
            elementToCapture.style.maxHeight = originalStyle.maxHeight;
        }
         setMessages(originalMessages); // Restore original messages
         alert(`Failed to export chat: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsExporting(false);
    }
  };
  // --- End Download/Share Functionality ---


  const botAvatar = (
    <Avatar className="border-2 border-accent shadow-lg">
      <AvatarImage src={BOT_AVATAR_URL} alt="AI Avatar" data-ai-hint="golden robot" />
      <AvatarFallback>
        <Bot className="h-5 w-5 text-primary-foreground" />
      </AvatarFallback>
    </Avatar>
  );

  const userAvatar = (
    <Avatar className="border-2 border-primary shadow-lg">
      <AvatarImage src={USER_AVATAR_URL} alt="User Avatar" data-ai-hint="golden user outline" />
      <AvatarFallback>
        <User className="h-5 w-5 text-primary-foreground" />
      </AvatarFallback>
    </Avatar>
  );

  return (
    <div className="flex flex-col items-center justify-start min-h-screen py-8 bg-gradient-to-br from-background to-background/90 text-foreground">
      <div className="flex justify-between items-center w-full max-w-3xl px-4 mb-6">
        <h1 className="text-3xl sm:text-4xl font-bold text-primary flex items-center gap-2 sm:gap-3">
            <Lightbulb className="h-7 w-7 sm:h-8 sm:w-8 text-accent animate-pulse" /> Homework Helper Bot
        </h1>
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" className="bg-primary/80 border-primary/60 hover:bg-primary/70 text-primary-foreground disabled:opacity-60" disabled={isLoading || isExporting || messages.filter(m => !m.isStreaming).length === 0}>
                {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                <span className="sr-only">Download Options</span>
            </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="bg-popover border-border text-popover-foreground shadow-lg">
                 <DropdownMenuItem
                    onClick={() => exportChat('pdf')}
                    disabled={isExporting || messages.filter(m => !m.isStreaming).length === 0} // Disable if exporting or no non-streaming messages
                    className="hover:bg-accent/10 focus:bg-accent/10 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <FileText className="mr-2 h-4 w-4" />
                    <span>Export Chat as PDF</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                    onClick={() => exportChat('png')}
                    disabled={isExporting || messages.filter(m => !m.isStreaming).length === 0} // Disable if exporting or no non-streaming messages
                    className="hover:bg-accent/10 focus:bg-accent/10 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <ImageIcon className="mr-2 h-4 w-4" />
                    <span>Export Chat as PNG</span>
                </DropdownMenuItem>
                 {/* Submenu for Handwritten Notes */}
                 <DropdownMenuSub>
                    <DropdownMenuSubTrigger
                        disabled={isExporting || messages.filter(m => !m.isStreaming && !m.error).length === 0} // Disable if exporting or no valid messages
                        className="hover:bg-accent/10 focus:bg-accent/10 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <NotebookPen className="mr-2 h-4 w-4" />
                        <span>Export Notes PDF</span>
                    </DropdownMenuSubTrigger>
                    <DropdownMenuPortal>
                        <DropdownMenuSubContent className="bg-popover border-border text-popover-foreground shadow-lg">
                             <p className="px-2 py-1.5 text-xs font-medium text-muted-foreground">Select Style:</p>
                             {handwritingStyles.map((style) => (
                                <DropdownMenuItem
                                    key={style.name}
                                    onClick={() => exportHandwrittenPdf(style)}
                                    disabled={isExporting}
                                    className="hover:bg-accent/10 focus:bg-accent/10 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    <span>{style.name}</span>
                                </DropdownMenuItem>
                             ))}
                        </DropdownMenuSubContent>
                    </DropdownMenuPortal>
                 </DropdownMenuSub>
                 {/* Add more export options here if needed (e.g., TXT, DOC - would require different implementation) */}
            </DropdownMenuContent>
        </DropdownMenu>
      </div>


      <div className="w-full max-w-3xl flex flex-col space-y-4 flex-grow px-4 mb-4"> {/* Added mb-4 */}
        <Card className="rounded-xl shadow-2xl bg-card/90 backdrop-blur-sm flex-grow flex flex-col overflow-hidden border border-border/50">
           <CardContent className="p-4 sm:p-6 flex-grow flex flex-col">
             {/* ScrollArea wraps the chat content */}
             <ScrollArea className="flex-grow w-full rounded-md -mr-2" viewportRef={scrollAreaViewportRef}> {/* Negative margin to offset scrollbar */}
               {/* Chat content container with ref and data attribute */}
              <div ref={chatContainerRef} data-chat-container className="flex flex-col space-y-4 pr-2 pb-4"> {/* Added padding bottom and ref */}
                {messages.map(message => (
                  <div
                    key={message.id}
                    className={`flex items-end space-x-3 ${
                      message.sender === 'user' ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    {message.sender === 'bot' && botAvatar}
                    <div
                      className={`rounded-lg p-3 text-sm shadow-md max-w-[85%] break-words transition-opacity duration-300 ease-in-out ${
                        message.sender === 'user'
                          ? 'bg-gradient-to-r from-primary to-primary/90 text-primary-foreground rounded-br-none animate-fade-in-right' // User message style
                          : message.error
                            ? 'bg-gradient-to-r from-destructive to-destructive/90 text-destructive-foreground border border-destructive/70 rounded-bl-none animate-fade-in-left' // Error message style
                            : 'bg-secondary/80 text-secondary-foreground rounded-bl-none animate-fade-in-left' // Bot message style
                      }`}
                    >
                      {message.sender === 'user' ? (
                        message.text
                      ) : message.error ? (
                         <span className='font-medium'>{message.text}</span> // Display error text directly, maybe emphasize
                      ) : message.isStreaming ? (
                         // Show streaming content with a blinking cursor/indicator
                         <>
                           <div className="prose prose-sm text-inherit max-w-none">
                             {formatBotMessage(message.text)}
                           </div>
                           <span className="inline-block w-1.5 h-4 bg-accent animate-pulse ml-1"></span> {/* Blinking cursor */}
                         </>
                      ) : (
                         // Render finalized bot message
                         <div className="prose prose-sm text-inherit max-w-none">
                           {formatBotMessage(message.text)}
                         </div>
                      )}
                    </div>
                    {message.sender === 'user' && userAvatar}
                  </div>
                ))}
                 {/* Removed the separate 'Thinking...' indicator as streaming provides immediate feedback */}
                 {/* Dummy div for reliable scrolling - give it a ref */}
                 <div ref={scrollDummyRef} className="h-1 w-1"></div>
              </div>
            </ScrollArea>
             {suggestedTerms.length > 0 && !isLoading && (
              <div className="flex flex-wrap justify-start gap-2 pt-3 mt-3 border-t border-border/30"> {/* Added mt-3 */}
                {suggestedTerms.map((term, index) => (
                  <Badge
                    key={index}
                    variant="outline"
                    className="bg-accent/20 text-accent-foreground border-accent/40 rounded-full px-3 py-1 text-xs font-medium cursor-pointer hover:bg-accent/30 transition-colors shadow-sm hover:shadow-md"
                    onClick={() => handleSuggestionClick(term)}
                    aria-label={`Suggest search term: ${term}`}
                  >
                    <Search className="h-3 w-3 mr-1 text-accent" /> {term}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <PromptInput
          currentValue={currentPrompt}
          onGenerateText={handleGenerateText}
          onInputChange={handleInputChange}
          isLoading={isLoading}
        />
      </div>
       <footer className="text-center text-muted-foreground text-xs mt-auto pb-4 flex items-center gap-1.5 justify-center"> {/* Added justify-center */}
         <Book className="h-3 w-3" /> Developed by MJ (Mohamed Jubair K)
       </footer>
    </div>
  );
}

// Simple fade-in animations (can be moved to globals.css)
const animationStyles = `
  @keyframes fade-in-left {
    from { opacity: 0; transform: translateX(-8px); }
    to { opacity: 1; transform: translateX(0); }
  }
  @keyframes fade-in-right {
    from { opacity: 0; transform: translateX(8px); }
    to { opacity: 1; transform: translateX(0); }
  }
  .animate-fade-in-left { animation: fade-in-left 0.4s ease-out forwards; }
  .animate-fade-in-right { animation: fade-in-right 0.4s ease-out forwards; }

   /* Blinking cursor animation */
   @keyframes blink {
    0%, 100% { opacity: 1; }
    50% { opacity: 0; }
   }
   .animate-pulse { /* Reusing pulse for blink effect */
     animation: blink 1s infinite;
   }


  /* Prose adjustments within chat */
  .prose {
    color: inherit; /* Inherit from chat bubble */
  }
  .prose h3 { /* Target the h3 used in formatting */
    color: hsl(var(--accent));
    margin-top: 0.5em; /* Adjust spacing */
    margin-bottom: 0.25em;
    font-size: 1.05em; /* Slightly larger than base text */
  }
  .prose strong {
     /* Use foreground or slightly brighter variation */
     color: hsl(var(--foreground));
     font-weight: 600; /* Ensure sufficient weight */
  }
   .prose ul {
     padding-left: 1.25em; /* Adjust list indent */
     margin-top: 0.25em;
     margin-bottom: 0.5em;
   }
   .prose ul > li::marker {
     color: hsl(var(--accent));
     font-weight: 600;
   }
   .prose p, .prose div > span { /* Target paragraphs and spans directly inside divs for line breaks */
      margin-top: 0.2em;
      margin-bottom: 0.2em;
      line-height: 1.5;
   }

`;

// Inject styles into the head (consider moving to globals.css for cleaner separation)
if (typeof window !== 'undefined') {
  let styleSheet = document.getElementById('animation-styles');
  if (!styleSheet) {
      styleSheet = document.createElement("style");
      styleSheet.id = 'animation-styles';
      styleSheet.type = "text/css";
      document.head.appendChild(styleSheet);
  }
   // Check if innerText needs updating (prevents appending duplicates on HMR)
  if (styleSheet.innerText !== animationStyles) {
    styleSheet.innerText = animationStyles;
  }
}
