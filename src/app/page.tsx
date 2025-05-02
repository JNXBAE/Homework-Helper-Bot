
'use client';

import {useState, useEffect, useRef, useCallback} from 'react';
import {PromptInput} from '@/components/prompt-input';
import {Avatar, AvatarFallback, AvatarImage} from '@/components/ui/avatar';
import {ScrollArea} from '@/components/ui/scroll-area';
import {generateHomeworkText} from '@/ai/flows/generate-homework-text';
import {suggestSearchTerms} from '@/ai/flows/suggest-search-terms';
import {Badge} from '@/components/ui/badge';
import {Card, CardContent} from '@/components/ui/card';
import {Bot, User, Lightbulb, Book, Search, Loader2, Download, FileText, Image as ImageIcon, NotebookPen} from 'lucide-react'; // Updated icons + NotebookPen
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { format } from 'date-fns'; // For formatting date

// Updated Avatars for the new theme
const USER_AVATAR_URL = 'https://picsum.photos/seed/user_golden_v4/48/48'; // Unique user avatar
const BOT_AVATAR_URL = 'https://picsum.photos/seed/bot_golden_v3/48/48'; // Unique bot avatar

interface Message {
  id: string;
  text: string;
  sender: 'user' | 'bot';
  error?: boolean;
}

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
      return <h3 key={`heading-${index}`} className="text-base font-semibold my-2 text-amber-300">{headingText}</h3>;
    }
    // Handle bold text enclosed in **
    const boldRegex = /\*\*(.*?)\*\*/g;
    const parts = section.split(boldRegex);

    const processPart = (part: string, isBold: boolean, partIndex: number) => {
       if (isBold) {
        return <strong key={`bold-${index}-${partIndex}`} className="font-semibold text-amber-100">{part}</strong>;
      } else {
        // Handle bullet points (lines starting with -) within non-bold parts
        const lines = part.split('\n').map(line => line.trim());
        const listItems = lines.filter(line => line.startsWith('- '));

        if (listItems.length > 0 && listItems.length === lines.filter(l => l.length > 0).length) {
          // If all non-empty lines are list items, render as a list
          return (
            <ul key={`list-${index}-${partIndex}`} className="list-disc list-inside my-1 space-y-0.5 pl-2 text-amber-50">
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
        return <div key={`paragraph-${index}`} className="my-1 text-amber-50">{elements}</div>;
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
  }, [messages]);

  const scrollToBottom = () => {
    // Use the dummy div for scrolling
    scrollDummyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  };

  const handleGenerateText = async (text: string) => {
    if (text.trim().length === 0) return; // Prevent empty submissions

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      text: text,
      sender: 'user',
    };

    setMessages(prevMessages => [...prevMessages, userMessage]);
    setIsLoading(true);
    setCurrentPrompt(''); // Clear input field immediately
    setSuggestedTerms([]);

    try {
      const response = await generateHomeworkText({prompt: text});

      if (response) {
        const botMessage: Message = {
          id: `bot-${Date.now()}`,
          text: response.generatedText,
          sender: 'bot',
          error: response.generatedText.startsWith('Sorry') || response.generatedText.startsWith('An unexpected error'),
        };
        setMessages(prevMessages => [...prevMessages, botMessage]);

        // Fetch suggestions only AFTER the bot responds successfully
        if (!botMessage.error) {
          const chatHistory = [...messages, userMessage, botMessage]
            .filter(m => !m.error) // Use only non-error messages for context
            .map(m => m.text);

          // Only fetch suggestions if history is meaningful
          if (chatHistory.length > 0) {
            const searchTermSuggestions = await suggestSearchTerms({
              chatHistory: chatHistory.slice(-5), // Limit history length for suggestions
            });

            if (searchTermSuggestions && Array.isArray(searchTermSuggestions.suggestedSearchTerms)) {
               setSuggestedTerms(searchTermSuggestions.suggestedSearchTerms.slice(0, 5)); // Ensure limit and array type
            } else {
              console.warn('Failed to fetch suggestions or received invalid format.');
              setSuggestedTerms([]);
            }
          } else {
             setSuggestedTerms([]);
          }
        } else {
           setSuggestedTerms([]); // Clear suggestions if bot response was error-like
        }
      } else {
        // Handle cases where the flow returns null (e.g., after retries fail)
        setMessages(prevMessages => [
          ...prevMessages,
          {
            id: `error-generate-${Date.now()}`,
            text: 'Failed to generate response after retries. Please try again later.',
            sender: 'bot',
            error: true,
          },
        ]);
         setSuggestedTerms([]); // Clear suggestions on generation error
      }
    } catch (error: any) {
      console.error('Error generating text:', error);
      setMessages(prevMessages => [
        ...prevMessages,
        {
          id: `error-catch-${Date.now()}`,
          text: `An unexpected error occurred: ${error.message || 'Unknown error'}`,
          sender: 'bot',
          error: true,
        },
      ]);
      setSuggestedTerms([]); // Clear suggestions on catch error
    } finally {
      setIsLoading(false);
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
            .filter(m => !m.error) // Filter out errors
            .map(m => m.text);
          // Add current input to history for context
          const historyForSuggestions = [...chatHistory.slice(-4), text]; // Use recent history + current input

          const searchTermSuggestions = await suggestSearchTerms({
            chatHistory: historyForSuggestions,
          });

           if (searchTermSuggestions && Array.isArray(searchTermSuggestions.suggestedSearchTerms)) {
            setSuggestedTerms(searchTermSuggestions.suggestedSearchTerms.slice(0, 5)); // Limit suggestions & check type
          } else {
            setSuggestedTerms([]);
          }
        } catch (error: any) {
          // Don't log suggestion errors aggressively in console during typing
          // console.error('Error generating suggestions during input:', error);
          setSuggestedTerms([]); // Clear suggestions on error
        }
      } else {
        setSuggestedTerms([]); // Clear suggestions if input is short or loading
      }
    },
    [messages, isLoading] // Add messages and isLoading as dependencies
  );

  const handleSuggestionClick = (term: string) => {
    setCurrentPrompt(term); // Set input field to suggestion
    handleGenerateText(term); // Immediately trigger generation
  };

  // --- Download/Share Functionality ---

  const exportHandwrittenPdf = async () => {
    if (messages.length === 0) {
      console.warn('No messages to export.');
      return;
    }
    setIsExporting(true);

    // Combine messages into a single text block for the PDF
    const fullChatText = messages
      .map(message => {
        const prefix = message.sender === 'user' ? 'You:' : 'Bot:';
        // Clean up the text - remove formatting specifics if needed
        let cleanText = message.text.replace(/#+\s?/g, ''); // Remove markdown headings
        cleanText = cleanText.replace(/\*\*(.*?)\*\*/g, '$1'); // Remove bold markdown
        cleanText = cleanText.replace(/-\s+/g, ''); // Remove bullet points
        return `${prefix} ${cleanText}`;
      })
      .join('\n\n'); // Double newline between messages

    try {
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      // Attempting to use a system/standard cursive font as fallback
      // Actual "handwritten" look depends heavily on available fonts and jsPDF capabilities.
      // The direct URL embedding approach is not reliable.
      try {
         // Try setting a generic cursive font - may or may not work depending on PDF viewer/system
         pdf.setFont('cursive'); // Standard PDF fonts: helvetica, times, courier. Cursive is not standard.
         // Fallback to a standard font if cursive isn't recognized
         // pdf.setFont('times', 'normal');
      } catch (fontError) {
         console.warn("Could not set 'cursive' font. Falling back to default.", fontError);
         pdf.setFont('helvetica'); // Default standard font
      }


      // --- A4 Layout ---
      const pageWidth = pdf.internal.pageSize.getWidth(); // Approx 210mm
      const pageHeight = pdf.internal.pageSize.getHeight(); // Approx 297mm
      const margin = 15; // mm
      const maxLineWidth = pageWidth - margin * 2;
      const lineHeight = 7; // Adjust based on font and desired spacing
      const fontSize = 12; // Standard font size

      pdf.setFontSize(fontSize);

      // --- Header ---
      const heading = "Homework Notes"; // Example Heading
      const dateStr = format(new Date(), 'MMMM d, yyyy');
      pdf.setFontSize(16); // Larger for heading
      pdf.text(heading, margin, margin + 5);
      pdf.setFontSize(10); // Smaller for date
      pdf.text(dateStr, pageWidth - margin - pdf.getTextWidth(dateStr), margin + 5);
      pdf.setFontSize(fontSize); // Reset to main text size

      // --- Content ---
      let y = margin + 25; // Start position for text below header

      // Split text into lines that fit the width
      const lines = pdf.splitTextToSize(fullChatText, maxLineWidth);

      lines.forEach((line: string) => {
        if (y + lineHeight > pageHeight - margin) {
          pdf.addPage();
          y = margin; // Reset Y for new page
          // Re-add header/date on new page? Optional.
            pdf.setFontSize(16); // Larger for heading
            pdf.text(heading, margin, margin + 5);
            pdf.setFontSize(10); // Smaller for date
            pdf.text(dateStr, pageWidth - margin - pdf.getTextWidth(dateStr), margin + 5);
            pdf.setFontSize(fontSize); // Reset to main text size
            y = margin + 25; // Reset Y for new page with header space
        }
        pdf.text(line, margin, y);
        y += lineHeight; // Move to the next line
      });

      // --- Save PDF ---
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `homework-helper-notes-${timestamp}.pdf`; // Updated filename
      pdf.save(filename);

    } catch (error) {
      console.error("Error exporting notes PDF:", error); // Updated error message
       alert(`Failed to export notes PDF: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsExporting(false);
    }
  };

  const exportChat = async (format: 'pdf' | 'png') => {
    if (!chatContainerRef.current || messages.length === 0 || typeof window === 'undefined') {
       console.warn('Chat container not found, no messages, or not in browser environment.');
      return;
    }
    setIsExporting(true);

    const elementToCapture = chatContainerRef.current;
    const originalStyle = {
        overflow: elementToCapture.style.overflow,
        height: elementToCapture.style.height,
        maxHeight: elementToCapture.style.maxHeight,
    };

    // Temporarily adjust styles for full capture
    elementToCapture.style.overflow = 'visible';
    elementToCapture.style.height = 'auto';
    elementToCapture.style.maxHeight = 'none';


    try {
        // Ensure background color is applied directly for capture consistency
        const computedStyle = window.getComputedStyle(document.body);
        const backgroundColor = computedStyle.backgroundColor || '#1c1917'; // Fallback to a dark color

        const canvas = await html2canvas(elementToCapture, {
            scale: 2, // Increase scale for better resolution
            useCORS: true, // If using external images like avatars
            backgroundColor: backgroundColor, // Ensure capture has background
            scrollX: 0,
            scrollY: 0, // Capture from top
            windowWidth: elementToCapture.scrollWidth,
            windowHeight: elementToCapture.scrollHeight,
            logging: true, // Enable logging for debugging
            onclone: (clonedDoc) => {
              // You might need to reapply some styles in the cloned document
              // if they are lost during the cloning process.
              const clonedChatContainer = clonedDoc.querySelector('[data-chat-container]');
              if (clonedChatContainer instanceof HTMLElement) {
                 clonedChatContainer.style.backgroundColor = backgroundColor;
                 // Ensure prose styles are applied if needed
                 clonedChatContainer.querySelectorAll('.prose').forEach(el => {
                     if (el instanceof HTMLElement) {
                         el.style.color = 'hsl(var(--foreground))'; // Reapply base text color if needed
                     }
                 });
              }

            }
        });

        // Restore original styles
        elementToCapture.style.overflow = originalStyle.overflow;
        elementToCapture.style.height = originalStyle.height;
        elementToCapture.style.maxHeight = originalStyle.maxHeight;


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

             // Check if canvas fits PDF page, otherwise scale down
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

             // Center the image on the page (optional)
             const x = (pdfWidth - imgWidth) / 2;
             const y = (pdfHeight - imgHeight) / 2;

             pdf.addImage(imgData, 'PNG', x, y, imgWidth, imgHeight);
             pdf.save(`${filename}.pdf`);
        }
    } catch (error) {
        console.error("Error exporting chat:", error);
        // Ensure original styles are restored even on error
        if(elementToCapture) { // Check if element still exists
            elementToCapture.style.overflow = originalStyle.overflow;
            elementToCapture.style.height = originalStyle.height;
            elementToCapture.style.maxHeight = originalStyle.maxHeight;
        }
        // Optionally show an error message to the user
         alert(`Failed to export chat: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsExporting(false);
    }
  };
  // --- End Download/Share Functionality ---


  const botAvatar = (
    <Avatar className="border-2 border-amber-400 shadow-lg">
      <AvatarImage src={BOT_AVATAR_URL} alt="AI Avatar" data-ai-hint="golden robot" />
      <AvatarFallback>
        <Bot className="h-5 w-5 text-amber-900" />
      </AvatarFallback>
    </Avatar>
  );

  const userAvatar = (
    <Avatar className="border-2 border-amber-600 shadow-lg">
      <AvatarImage src={USER_AVATAR_URL} alt="User Avatar" data-ai-hint="golden user outline" />
      <AvatarFallback>
        <User className="h-5 w-5 text-amber-100" />
      </AvatarFallback>
    </Avatar>
  );

  return (
    <div className="flex flex-col items-center justify-start min-h-screen py-8 bg-gradient-to-br from-amber-950 via-neutral-900 to-amber-950 text-foreground">
      <div className="flex justify-between items-center w-full max-w-3xl px-4 mb-6">
        <h1 className="text-3xl sm:text-4xl font-bold text-amber-300 flex items-center gap-2 sm:gap-3">
            <Lightbulb className="h-7 w-7 sm:h-8 sm:w-8 text-amber-300 animate-pulse" /> Homework Helper Bot
        </h1>
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" className="bg-amber-800 border-amber-600 hover:bg-amber-700 text-amber-100 disabled:opacity-60" disabled={isLoading || isExporting || messages.length === 0}>
                {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                <span className="sr-only">Download Options</span>
            </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="bg-amber-900 border-amber-700 text-amber-100 shadow-lg">
                 <DropdownMenuItem
                    onClick={() => exportChat('pdf')}
                    disabled={isExporting}
                    className="hover:bg-amber-800 focus:bg-amber-800 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <FileText className="mr-2 h-4 w-4" />
                    <span>Export Chat as PDF</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                    onClick={() => exportChat('png')}
                    disabled={isExporting}
                    className="hover:bg-amber-800 focus:bg-amber-800 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <ImageIcon className="mr-2 h-4 w-4" />
                    <span>Export Chat as PNG</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                    onClick={exportHandwrittenPdf} // Use the updated export function
                    disabled={isExporting || messages.length === 0}
                    className="hover:bg-amber-800 focus:bg-amber-800 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <NotebookPen className="mr-2 h-4 w-4" />
                    <span>Export Notes PDF</span> {/* Updated label */}
                </DropdownMenuItem>
                 {/* Add more export options here if needed (e.g., TXT, DOC - would require different implementation) */}
            </DropdownMenuContent>
        </DropdownMenu>
      </div>


      <div className="w-full max-w-3xl flex flex-col space-y-4 flex-grow px-4 mb-4"> {/* Added mb-4 */}
        <Card className="rounded-xl shadow-2xl bg-gradient-to-b from-neutral-800/80 to-neutral-900/90 backdrop-blur-sm flex-grow flex flex-col overflow-hidden border border-amber-700/50">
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
                          ? 'bg-gradient-to-r from-amber-600 to-amber-500 text-amber-950 rounded-br-none animate-fade-in-right' // User message style
                          : message.error
                            ? 'bg-gradient-to-r from-red-700 to-red-600 text-red-100 border border-red-500 rounded-bl-none animate-fade-in-left' // Error message style
                            : 'bg-neutral-700/90 text-amber-50 rounded-bl-none animate-fade-in-left' // Bot message style
                      }`}
                    >
                      {message.sender === 'user' ? (
                        message.text
                      ) : message.error ? (
                         <span className='font-medium'>{message.text}</span> // Display error text directly, maybe emphasize
                      ) : (
                         // Use a container for formatted bot message for consistent styling
                         <div className="prose prose-sm text-inherit max-w-none">
                           {formatBotMessage(message.text)}
                         </div>
                      )}
                    </div>
                    {message.sender === 'user' && userAvatar}
                  </div>
                ))}
                 {isLoading && (
                  <div className="flex items-center space-x-3 justify-start animate-fade-in-left">
                    {botAvatar}
                    <div className="rounded-lg p-3 text-sm bg-neutral-700/80 text-amber-100 shadow-md animate-pulse flex items-center space-x-2">
                       <Loader2 className="h-4 w-4 animate-spin text-amber-400" />
                       <span>Thinking...</span>
                    </div>
                  </div>
                )}
                 {/* Dummy div for reliable scrolling - give it a ref */}
                 <div ref={scrollDummyRef} className="h-1 w-1"></div>
              </div>
            </ScrollArea>
             {suggestedTerms.length > 0 && !isLoading && (
              <div className="flex flex-wrap justify-start gap-2 pt-3 mt-3 border-t border-amber-700/30"> {/* Added mt-3 */}
                {suggestedTerms.map((term, index) => (
                  <Badge
                    key={index}
                    variant="outline"
                    className="bg-amber-800/60 text-amber-100 border-amber-600/60 rounded-full px-3 py-1 text-xs font-medium cursor-pointer hover:bg-amber-700/70 transition-colors shadow-sm hover:shadow-md"
                    onClick={() => handleSuggestionClick(term)}
                    aria-label={`Suggest search term: ${term}`}
                  >
                    <Search className="h-3 w-3 mr-1 text-amber-300" /> {term}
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
       <footer className="text-center text-amber-400/70 text-xs mt-auto pb-4 flex items-center gap-1.5 justify-center"> {/* Added justify-center */}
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

// Preload the font if possible - This is not used for PDF generation anymore,
// but might be useful for UI styling if Patrick Hand is needed elsewhere.
// if (typeof window !== 'undefined') {
//   const link = document.createElement('link');
//   link.href = 'https://fonts.googleapis.com/css2?family=Patrick+Hand&display=swap';
//   link.rel = 'stylesheet';
//   document.head.appendChild(link);
// }
