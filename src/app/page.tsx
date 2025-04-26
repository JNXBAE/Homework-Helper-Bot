'use client';

import {useState, useEffect, useRef} from 'react';

import {TextDisplay} from '@/components/text-display';
import {PromptInput} from '@/components/prompt-input';
import {Avatar, AvatarFallback, AvatarImage} from '@/components/ui/avatar';
import {ScrollArea} from '@/components/ui/scroll-area';
import {generateHomeworkText} from '@/ai/flows/generate-homework-text';
import {
  suggestSearchTerms
} from '@/ai/flows/suggest-search-terms';

const USER_AVATAR_URL = 'https://picsum.photos/id/237/48/48';
const BOT_AVATAR_URL = 'https://picsum.photos/id/870/48/48';

interface Message {
  id: string;
  text: string;
  sender: 'user' | 'bot';
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const scrollAreaRef = useRef<React.ElementRef<typeof ScrollArea>>(null);
  const [suggestedTerms, setSuggestedTerms] = useState<string[]>([]);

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

  return (
    <div className="flex flex-col items-center justify-start min-h-screen py-2 bg-background">
      <h1 className="text-2xl font-bold mb-4">Homework Helper</h1>

      <div className="w-full max-w-2xl flex flex-col space-y-4">
        <ScrollArea className="h-[500px] w-full rounded-md border p-4">
          <div className="flex flex-col space-y-2">
            {messages.map(message => (
              <div
                key={message.id}
                className={`flex items-start space-x-2 ${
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
                  className={`rounded-lg p-2 text-sm break-words ${
                    message.sender === 'user'
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-secondary text-secondary-foreground'
                  }`}
                >
                  {message.text}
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
              <div className="flex items-center space-x-2 justify-start">
                <Avatar>
                  <AvatarImage src={BOT_AVATAR_URL} alt="AI Avatar" />
                  <AvatarFallback>AI</AvatarFallback>
                </Avatar>
                <div className="rounded-lg p-2 text-sm bg-secondary text-secondary-foreground">
                  Generating...
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        <PromptInput onGenerateText={handleGenerateText} />
      </div>
    </div>
  );
}
