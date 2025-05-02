
'use client';

import {useState, useEffect, useRef, useCallback} from 'react';
import {PromptInput} from '@/components/prompt-input';
import {Avatar, AvatarFallback, AvatarImage} from '@/components/ui/avatar';
import {ScrollArea} from '@/components/ui/scroll-area';
import {generateHomeworkText} from '@/ai/flows/generate-homework-text';
import {suggestSearchTerms} from '@/ai/flows/suggest-search-terms';
import {Badge} from '@/components/ui/badge';
import {Card, CardContent} from '@/components/ui/card';
import {Bot, User, Lightbulb, Book, Search, Loader2, Download, FileText, Image as ImageIcon} from 'lucide-react'; // Updated icons
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

// Updated Avatars for the new theme
const USER_AVATAR_URL = 'https://picsum.photos/seed/user_gold_theme/48/48'; // Unique user avatar
const BOT_AVATAR_URL = 'https://picsum.photos/seed/bot_gold_theme/48/48'; // Unique bot avatar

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
      return <h2 key={`heading-${index}`} className="text-lg font-semibold my-2 text-amber-300">{headingText}</h2>;
    }
    // Handle bold text enclosed in **
    const boldRegex = /\*\*(.*?)\*\*/g;
    const parts = section.split(boldRegex);

    const processPart = (part: string, isBold: boolean, partIndex: number) => {
       if (isBold) {
        return <strong key={`bold-${index}-${partIndex}`} className="font-bold text-amber-100">{part}</strong>;
      } else {
        // Handle bullet points within non-bold parts
        if (part.trim().startsWith('- ')) {
          const listItems = part.split('\n').filter(item => item.trim().startsWith('- '));
          return (
            <ul key={`list-${index}-${partIndex}`} className="list-disc list-inside my-1 space-y-1 pl-2 text-amber-50">
              {listItems.map((item, itemIndex) => (
                <li key={`list-item-${index}-${partIndex}-${itemIndex}`}>{item.substring(item.indexOf('- ') + 2)}</li>
              ))}
            </ul>
          );
        } else {
           // Standard paragraph text
           return <span key={`span-${index}-${partIndex}`}>{part}</span>;
        }
      }
    };

    // Combine parts back into a paragraph or keep sections separate
    const elements = parts.map((part, partIndex) => processPart(part, partIndex % 2 !== 0, partIndex));

    // Check if the original section was just a list
     if (!section.startsWith('# ') && elements.length === 1 && typeof elements[0] !== 'string' && (elements[0] as React.ReactElement)?.type === 'ul') {
        return elements[0]; // Return the list directly
    } else if (!section.startsWith('# ')) {
        // Wrap combined elements in a paragraph, ensuring proper spacing
        return <p key={`paragraph-${index}`} className="my-1 text-amber-50">{elements}</p>;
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

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    if (scrollAreaViewportRef.current) {
      // Use scrollIntoView on a dummy element at the bottom for more reliable scrolling
      const dummy = scrollAreaViewportRef.current.querySelector('#scroll-dummy');
      dummy?.scrollIntoView({behavior: 'smooth'});
    }
  };

  const handleGenerateText = async (text: string) => {
    const userMessage: Message = {
      id: `user-${Date.now()}`,
      text: text,
      sender: 'user',
    };

    setMessages(prevMessages => [...prevMessages, userMessage]);
    setIsLoading(true);
    setCurrentPrompt('');
    setSuggestedTerms([]);

    try {
      const response = await generateHomeworkText({prompt: text});

      if (response) {
        const botMessage: Message = {
          id: `bot-${Date.now()}`,
          text: response.generatedText,
          sender: 'bot',
        };
        setMessages(prevMessages => [...prevMessages, botMessage]);

        // Only fetch suggestions AFTER the bot responds
        // Avoid suggesting if the bot response was an error message
        if (!response.generatedText.startsWith('Sorry') && !response.generatedText.startsWith('An unexpected error')) {
          const chatHistory = [...messages, userMessage, botMessage]
            .filter(m => !m.error && !m.text.startsWith('Sorry') && !m.text.startsWith('An unexpected error')) // Filter out error messages from history used for suggestions
            .map(m => m.text);

          // Only fetch suggestions if history is meaningful
          if (chatHistory.length > 0) {
            const searchTermSuggestions = await suggestSearchTerms({
              chatHistory: chatHistory,
            });

            if (searchTermSuggestions) {
              setSuggestedTerms(searchTermSuggestions.suggestedSearchTerms);
            } else {
              console.warn('Failed to fetch suggestions.');
              setSuggestedTerms([]);
            }
          } else {
             setSuggestedTerms([]);
          }
        } else {
           setSuggestedTerms([]); // Clear suggestions if bot response was error-like
        }
      } else {
        setMessages(prevMessages => [
          ...prevMessages,
          {
            id: `error-generate-${Date.now()}`,
            text: 'Failed to generate response. Please try again.',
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
          text: error.message || 'An unexpected error occurred.',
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

      // Fetch suggestions only if the user is typing and not loading
      if (text.trim().length > 2 && !isLoading) {
        try {
           const chatHistory = messages
            .filter(m => !m.error && !m.text.startsWith('Sorry') && !m.text.startsWith('An unexpected error')) // Filter out errors
            .map(m => m.text);
          // Add current input to history for context only if history exists
          const historyForSuggestions = chatHistory.length > 0 ? [...chatHistory, text] : [text];

          const searchTermSuggestions = await suggestSearchTerms({
            chatHistory: historyForSuggestions,
          });

          if (searchTermSuggestions) {
            setSuggestedTerms(searchTermSuggestions.suggestedSearchTerms.slice(0, 5)); // Limit suggestions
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
    [messages, isLoading]
  );

  const handleSuggestionClick = (term: string) => {
    setCurrentPrompt(term);
    handleGenerateText(term);
  };

  // --- Download/Share Functionality ---
  const exportChat = async (format: 'pdf' | 'png') => {
    if (!chatContainerRef.current || messages.length === 0) {
      console.warn('No chat content to export.');
      return;
    }
    setIsExporting(true);

    // Temporarily adjust styles for capture if needed
    const originalStyle = chatContainerRef.current.style.overflow;
    chatContainerRef.current.style.overflow = 'visible'; // Ensure all content is rendered for capture

    try {
        const canvas = await html2canvas(chatContainerRef.current, {
            scale: 2, // Increase scale for better resolution
            useCORS: true, // If using external images like avatars
            backgroundColor: 'hsl(var(--card))', // Use card background for consistency
            scrollX: 0, // Ensure we capture from the top-left
            scrollY: -window.scrollY, // Adjust for current scroll position
            windowWidth: chatContainerRef.current.scrollWidth,
            windowHeight: chatContainerRef.current.scrollHeight
        });

        chatContainerRef.current.style.overflow = originalStyle; // Restore original style

        const imgData = canvas.toDataURL('image/png');
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const filename = `homework-helper-chat-${timestamp}`;

        if (format === 'png') {
            const link = document.createElement('a');
            link.download = `${filename}.png`;
            link.href = imgData;
            link.click();
        } else if (format === 'pdf') {
            const pdf = new jsPDF({
                orientation: 'portrait',
                unit: 'px',
                format: [canvas.width, canvas.height] // Use canvas dimensions for PDF size
            });
            pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height);
            pdf.save(`${filename}.pdf`);
        }
    } catch (error) {
        console.error("Error exporting chat:", error);
        chatContainerRef.current.style.overflow = originalStyle; // Ensure style is restored on error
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
      <AvatarImage src={USER_AVATAR_URL} alt="User Avatar" data-ai-hint="golden user silhouette" />
      <AvatarFallback>
        <User className="h-5 w-5 text-amber-100" />
      </AvatarFallback>
    </Avatar>
  );

  return (
    <div className="flex flex-col items-center justify-start min-h-screen py-8 bg-gradient-to-br from-amber-950 via-neutral-900 to-amber-950">
      <div className="flex justify-between items-center w-full max-w-3xl px-4 mb-6">
        <h1 className="text-4xl font-bold text-amber-300 flex items-center gap-3">
            <Lightbulb className="h-8 w-8 text-amber-300 animate-pulse" /> Homework Helper Bot
        </h1>
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" className="bg-amber-800 border-amber-600 hover:bg-amber-700 text-amber-100" disabled={isLoading || isExporting || messages.length === 0}>
                {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                <span className="sr-only">Download Chat</span>
            </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="bg-amber-900 border-amber-700 text-amber-100">
                <DropdownMenuItem onClick={() => exportChat('pdf')} className="hover:bg-amber-800 focus:bg-amber-800 cursor-pointer">
                    <FileText className="mr-2 h-4 w-4" />
                    <span>Export as PDF</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => exportChat('png')} className="hover:bg-amber-800 focus:bg-amber-800 cursor-pointer">
                    <ImageIcon className="mr-2 h-4 w-4" />
                    <span>Export as PNG</span>
                </DropdownMenuItem>
                 {/* Add more export options here if needed (e.g., TXT, DOC) */}
            </DropdownMenuContent>
        </DropdownMenu>
      </div>


      <div className="w-full max-w-3xl flex flex-col space-y-4 flex-grow px-4">
        <Card className="rounded-xl shadow-2xl bg-gradient-to-b from-neutral-800 to-neutral-900 flex-grow flex flex-col overflow-hidden border border-amber-700/50">
           <CardContent className="p-4 sm:p-6 flex-grow flex flex-col">
             {/* Add ref to the scroll area's content parent */}
             <ScrollArea className="flex-grow w-full rounded-md" viewportRef={scrollAreaViewportRef}>
              <div ref={chatContainerRef} className="flex flex-col space-y-4 pr-2 pb-4"> {/* Add padding bottom and ref */}
                {messages.map(message => (
                  <div
                    key={message.id}
                    className={`flex items-end space-x-3 ${
                      message.sender === 'user' ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    {message.sender === 'bot' && botAvatar}
                    <div
                      className={`rounded-lg p-3 text-sm shadow-md max-w-[85%] break-words transition-all duration-300 ease-in-out ${
                        message.sender === 'user'
                          ? 'bg-gradient-to-r from-amber-600 to-amber-500 text-amber-950 rounded-br-none animate-fade-in-right' // User message style
                          : message.error
                            ? 'bg-red-800 text-red-100 border border-red-600 rounded-bl-none animate-fade-in-left' // Error message style
                            : 'bg-neutral-700 text-amber-50 rounded-bl-none animate-fade-in-left' // Bot message style
                      }`}
                    >
                      {message.sender === 'user' ? (
                        message.text
                      ) : message.error ? (
                        message.text // Display error text directly
                      ) : (
                         // Enhanced bot message formatting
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
                 {/* Dummy div for reliable scrolling */}
                 <div id="scroll-dummy" className="h-1"></div>
              </div>
            </ScrollArea>
             {suggestedTerms.length > 0 && !isLoading && (
              <div className="flex flex-wrap justify-start gap-2 pt-3 border-t border-amber-700/30">
                {suggestedTerms.map((term, index) => (
                  <Badge
                    key={index}
                    variant="outline"
                    className="bg-amber-800/50 text-amber-100 border-amber-600/50 rounded-full px-3 py-1 text-xs font-medium cursor-pointer hover:bg-amber-700/60 transition-colors shadow-sm hover:shadow-md"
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
       <footer className="text-center text-amber-400/70 text-xs mt-6 pb-4 flex items-center gap-1.5">
         <Book className="h-3 w-3" /> Homework Helper Bot - Powered by Genkit
       </footer>
    </div>
  );
}

// Simple fade-in animations (add to globals.css or keep inline if preferred)
const animationStyles = `
  @keyframes fade-in-left {
    from { opacity: 0; transform: translateX(-10px); }
    to { opacity: 1; transform: translateX(0); }
  }
  @keyframes fade-in-right {
    from { opacity: 0; transform: translateX(10px); }
    to { opacity: 1; transform: translateX(0); }
  }
  .animate-fade-in-left { animation: fade-in-left 0.3s ease-out forwards; }
  .animate-fade-in-right { animation: fade-in-right 0.3s ease-out forwards; }

  /* Ensure prose styles don't override chat bubble text color */
  .prose {
    color: inherit; /* Inherit color from parent (.text-amber-50) */
  }
  .prose h2, .prose h3, .prose h4 {
    color: hsl(var(--accent)); /* Use accent color for headings */
  }
  .prose strong {
     color: hsl(var(--foreground)); /* Use foreground for strong text */
  }
   .prose ul > li::marker {
     color: hsl(var(--accent)); /* Style list markers */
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
  styleSheet.innerText = animationStyles;
}
