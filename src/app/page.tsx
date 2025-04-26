'use client';

import {useState, useEffect, useRef} from 'react';

import {PromptInput} from '@/components/prompt-input';
import {Avatar, AvatarFallback, AvatarImage} from '@/components/ui/avatar';
import {ScrollArea} from '@/components/ui/scroll-area';
import {generateHomeworkText} from '@/ai/flows/generate-homework-text';
import {
  suggestSearchTerms
} from '@/ai/flows/suggest-search-terms';
import {Badge} from "@/components/ui/badge";
import {Card, CardContent} from "@/components/ui/card";

const USER_AVATAR_URL = 'https://picsum.photos/id/237/48/48';
const BOT_AVATAR_URL = 'https://picsum.photos/id/870/48/48';

interface Message {
  id: string;
  text: string;
  sender: 'user' | 'bot';
}

// Function to format the bot's message with improved readability
const formatBotMessage = (text: string): React.ReactNode[] => {
  const sections = text.split('\n\n');
  return sections.map((section, index) => {
    if (section.startsWith('# ')) {
      // Heading
      const headingText = section.substring(2);
      return <h2 key={`heading-${index}`} className="font-semibold mb-2">{headingText}</h2>;
    } else if (section.startsWith('- ')) {
      // Bullet points
      const listItems = section.split('\n').filter(item => item.startsWith('- '));
      return (
        <ul key={`list-${index}`} className="list-disc list-inside mb-2">
          {listItems.map((item, itemIndex) => (
            <li key={`list-item-${itemIndex}`}>{item.substring(2)}</li>
          ))}
        </ul>
      );
    } else {
      // Short sentences or paragraphs
      return <p key={`paragraph-${index}`} className="mb-2">{section}</p>;
    }
  });
};

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const scrollAreaRef = useRef<React.ElementRef<typeof ScrollArea>>(null);
  const [suggestedTerms, setSuggestedTerms] = useState<string[]>([]);
  const [currentPrompt, setCurrentPrompt] = useState<string>('');

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    scrollAreaRef.current?.scrollToBottom();
  };

  const handleGenerateText = async (text: string) => {
    const userMessage: Message = {
      id: `user-${Date.now()}`,
      text: text,
      sender: 'user',
    };

    setMessages(prevMessages => [...prevMessages, userMessage]);

    setIsLoading(true);
    try {
      const response = await generateHomeworkText({prompt: text});

      const botMessage: Message = {
        id: `bot-${Date.now()}`,
        text: response.generatedText,
        sender: 'bot',
      };

      setMessages(prevMessages => [...prevMessages, botMessage]);

      // After generating text, suggest search terms
      const chatHistory = messages.map(m => m.text);
      const searchTermSuggestions = await suggestSearchTerms({
        chatHistory: [...chatHistory, text],
      });
      setSuggestedTerms(searchTermSuggestions.suggestedSearchTerms);
    } catch (error) {
      console.error('Error generating text:', error);
      setMessages(prevMessages => [
        ...prevMessages,
        {
          id: `error-${Date.now()}`,
          text: 'An error occurred while generating the text.',
          sender: 'bot',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = async (text: string) => {
      setCurrentPrompt(text);

      // Suggest search terms based on the current prompt
      if (text.trim() !== '') {
        try {
          const chatHistory = messages.map(m => m.text);
          const searchTermSuggestions = await suggestSearchTerms({
            chatHistory: [...chatHistory, text],
          });
          setSuggestedTerms(searchTermSuggestions.suggestedSearchTerms);
        } catch (error) {
          console.error('Error generating suggestions:', error);
          setSuggestedTerms([]); // Clear suggestions in case of error
        }
      } else {
        setSuggestedTerms([]); // Clear suggestions if the input is empty
      }
  };

  return (
    <div className="flex flex-col items-center justify-start min-h-screen py-4 bg-background">
      <h1 className="text-2xl font-bold mb-4">Homework Helper</h1>

      <div className="w-full max-w-3xl flex flex-col space-y-4">
        <Card className="rounded-xl shadow-md">
          <CardContent className="p-6">
            <ScrollArea className="h-[500px] w-full rounded-md">
              <div className="flex flex-col space-y-3">
                {messages.map(message => (
                  <div
                    key={message.id}
                    className={`flex items-start space-x-3 ${
                      message.sender === 'user' ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    {message.sender === 'bot' && (
                      <Avatar>
                        <AvatarImage src={BOT_AVATAR_URL} alt="AI Avatar" />
                        <AvatarFallback>AI</AvatarFallback>
                      </Avatar>
                    )}
                    <div
                      className={`rounded-lg p-3 text-sm break-words shadow-sm ${
                        message.sender === 'user'
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-secondary text-secondary-foreground'
                      }`}
                    >
                      {message.sender === 'user' ? (
                        message.text
                      ) : (
                        <div>
                          {formatBotMessage(message.text)}
                        </div>
                      )}
                    </div>
                    {message.sender === 'user' && (
                      <Avatar>
                        <AvatarImage src={USER_AVATAR_URL} alt="User Avatar" />
                        <AvatarFallback>US</AvatarFallback>
                      </Avatar>
                    )}
                  </div>
                ))}
                {isLoading && (
                  <div className="flex items-center space-x-3 justify-start">
                    <Avatar>
                      <AvatarImage src={BOT_AVATAR_URL} alt="AI Avatar" />
                      <AvatarFallback>AI</AvatarFallback>
                    </Avatar>
                    <div className="rounded-lg p-3 text-sm bg-secondary text-secondary-foreground shadow-sm">
                      Generating...
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        <PromptInput onGenerateText={handleGenerateText} onInputChange={handleInputChange} />

        {suggestedTerms.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2 mt-4">
            {suggestedTerms.map((term, index) => (
              <Badge key={index} className="bg-accent text-accent-foreground rounded-full px-3 py-1 text-sm font-semibold">
                {term}
              </Badge>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
