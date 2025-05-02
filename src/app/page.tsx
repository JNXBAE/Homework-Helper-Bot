'use client';

import {useState, useEffect, useRef, useCallback} from 'react';
import {PromptInput} from '@/components/prompt-input';
import {Avatar, AvatarFallback, AvatarImage} from '@/components/ui/avatar';
import {ScrollArea} from '@/components/ui/scroll-area';
import {generateHomeworkText} from '@/ai/flows/generate-homework-text';
import {suggestSearchTerms} from '@/ai/flows/suggest-search-terms';
import {Badge} from '@/components/ui/badge';
import {Card, CardContent} from '@/components/ui/card';
import {Bot, User, Lightbulb, Book, Search, Loader2} from 'lucide-react'; // Updated icons

// Updated Avatars for the new theme
const USER_AVATAR_URL = 'https://picsum.photos/seed/golden_user/48/48'; // Placeholder user avatar with golden theme
const BOT_AVATAR_URL = 'https://picsum.photos/seed/golden_bot/48/48'; // Placeholder bot avatar with golden theme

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
    if (section.startsWith('# ')) {
      const headingText = section.substring(2);
      return <h2 key={`heading-${index}`}>{headingText}</h2>;
    } else if (section.startsWith('- ')) {
      const listItems = section.split('\n').filter(item => item.startsWith('- '));
      return (
        <ul key={`list-${index}`}>
          {listItems.map((item, itemIndex) => (
            <li key={`list-item-${itemIndex}`}>{item.substring(2)}</li>
          ))}
        </ul>
      );
    } else {
      // Basic paragraph formatting
      return <p key={`paragraph-${index}`}>{section}</p>;
    }
  });
};


export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const scrollAreaViewportRef = useRef<HTMLDivElement>(null); // Ref for the viewport
  const [suggestedTerms, setSuggestedTerms] = useState<string[]>([]);
  const [currentPrompt, setCurrentPrompt] = useState<string>('');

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
        const chatHistory = [...messages, userMessage, botMessage].map(m => m.text);
        const searchTermSuggestions = await suggestSearchTerms({
          chatHistory: chatHistory,
        });

        if (searchTermSuggestions) {
          setSuggestedTerms(searchTermSuggestions.suggestedSearchTerms);
        } else {
          // Handle suggestion fetch error silently or with a minimal log
          console.warn('Failed to fetch suggestions.');
          setSuggestedTerms([]);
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
      setSuggestedTerms([]);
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
          const chatHistory = messages.map(m => m.text);
          // Add current input to history for context
          const searchTermSuggestions = await suggestSearchTerms({
            chatHistory: [...chatHistory, text],
          });

          if (searchTermSuggestions) {
            setSuggestedTerms(searchTermSuggestions.suggestedSearchTerms.slice(0, 5)); // Limit suggestions
          } else {
            setSuggestedTerms([]);
          }
        } catch (error: any) {
          console.error('Error generating suggestions during input:', error);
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

  const botAvatar = (
    <Avatar className="border-2 border-accent shadow-lg">
      <AvatarImage src={BOT_AVATAR_URL} alt="AI Avatar" data-ai-hint="golden abstract robot" />
      <AvatarFallback>
        <Bot className="h-5 w-5 text-accent-foreground" />
      </AvatarFallback>
    </Avatar>
  );

  const userAvatar = (
    <Avatar className="border-2 border-primary shadow-lg">
      <AvatarImage src={USER_AVATAR_URL} alt="User Avatar" data-ai-hint="golden user silhouette" />
      <AvatarFallback>
        <User className="h-5 w-5 text-primary-foreground" />
      </AvatarFallback>
    </Avatar>
  );

  return (
    <div className="flex flex-col items-center justify-start min-h-screen py-8 bg-gradient-to-br from-background via-muted to-background">
      <h1 className="text-4xl font-bold mb-8 text-primary flex items-center gap-3">
        <Lightbulb className="h-8 w-8 text-primary animate-pulse" /> Golden Chat AI
      </h1>

      <div className="w-full max-w-3xl flex flex-col space-y-4 flex-grow px-4">
        <Card className="rounded-xl shadow-2xl bg-card flex-grow flex flex-col overflow-hidden border border-primary/30">
           <CardContent className="p-4 sm:p-6 flex-grow flex flex-col">
             <ScrollArea className="flex-grow w-full rounded-md" viewportRef={scrollAreaViewportRef}>
              <div className="flex flex-col space-y-4 pr-2 pb-4"> {/* Add padding bottom */}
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
                          ? 'bg-gradient-to-r from-primary to-accent text-primary-foreground rounded-br-none animate-fade-in-right' // User message style
                          : message.error
                            ? 'bg-destructive text-destructive-foreground rounded-bl-none animate-fade-in-left' // Error message style
                            : 'bg-secondary text-secondary-foreground rounded-bl-none animate-fade-in-left' // Bot message style
                      }`}
                    >
                      {message.sender === 'user' ? (
                        message.text
                      ) : message.error ? (
                        message.text
                      ) : (
                         // Use prose for enhanced bot message formatting
                        <div className="prose prose-sm text-inherit prose-headings:text-accent prose-strong:text-foreground">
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
                    <div className="rounded-lg p-3 text-sm bg-secondary/80 text-secondary-foreground shadow-md animate-pulse flex items-center space-x-2">
                       <Loader2 className="h-4 w-4 animate-spin" />
                       <span>Thinking...</span>
                    </div>
                  </div>
                )}
                 {/* Dummy div for reliable scrolling */}
                 <div id="scroll-dummy" className="h-1"></div>
              </div>
            </ScrollArea>
             {suggestedTerms.length > 0 && !isLoading && (
              <div className="flex flex-wrap justify-start gap-2 pt-3 border-t border-border/50">
                {suggestedTerms.map((term, index) => (
                  <Badge
                    key={index}
                    variant="outline"
                    className="bg-accent/10 text-accent-foreground border-accent/30 rounded-full px-3 py-1 text-xs font-medium cursor-pointer hover:bg-accent/20 transition-colors shadow-sm hover:shadow-md"
                    onClick={() => handleSuggestionClick(term)}
                    aria-label={`Suggest search term: ${term}`}
                  >
                    <Search className="h-3 w-3 mr-1" /> {term}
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
       <footer className="text-center text-muted-foreground text-xs mt-6 pb-4 flex items-center gap-1.5">
         <Book className="h-3 w-3" /> AI Homework Helper - Powered by Genkit & Golden Insights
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
`;

// Inject styles into the head (consider moving to globals.css for cleaner separation)
if (typeof window !== 'undefined') {
  const styleSheet = document.createElement("style");
  styleSheet.type = "text/css";
  styleSheet.innerText = animationStyles;
  document.head.appendChild(styleSheet);
}
