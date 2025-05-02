'use client';

import {useState, useEffect, useRef, useCallback} from 'react';
import {PromptInput} from '@/components/prompt-input';
import {Avatar, AvatarFallback, AvatarImage} from '@/components/ui/avatar';
import {ScrollArea} from '@/components/ui/scroll-area';
import {generateHomeworkText} from '@/ai/flows/generate-homework-text';
import {suggestSearchTerms} from '@/ai/flows/suggest-search-terms';
import {Badge} from '@/components/ui/badge';
import {Card, CardContent} from '@/components/ui/card';
import {motion} from 'framer-motion';
import {Lightbulb, Book, Search} from 'lucide-react';

const USER_AVATAR_URL =
  'https://firebasestorage.googleapis.com/v0/b/nextn-e8113.appspot.com/o/user-avatar.png?alt=media&token=7b46a710-b21f-4e74-8f59-98e52973c225';
const BOT_AVATAR_URL = 'https://picsum.photos/id/870/48/48';

interface Message {
  id: string;
  text: string;
  sender: 'user' | 'bot';
  error?: boolean; // Add an error property to the Message interface
}

// Function to format the bot's message with improved readability and remove commas
const formatBotMessage = (text: string): React.ReactNode[] => {
  // Remove all commas from the text
  const textWithoutCommas = text.replace(/,/g, '');

  const sections = textWithoutCommas.split('\n\n');
  return sections.map((section, index) => {
    if (section.startsWith('# ')) {
      // Heading
      const headingText = section.substring(2);
      return (
        <h2 key={`heading-${index}`} className="font-semibold mb-2">
          {headingText}
        </h2>
      );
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
      return (
        <p key={`paragraph-${index}`} className="mb-2">
          {section}
        </p>
      );
    }
  });
};

const fadeInVariants = {
  initial: {opacity: 0},
  animate: {opacity: 1, transition: {duration: 0.5}},
  exit: {opacity: 0, transition: {duration: 0.3}},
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

      if (response) {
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

        if (searchTermSuggestions) {
          setSuggestedTerms(searchTermSuggestions.suggestedSearchTerms);
        } else {
          setMessages(prevMessages => [
            ...prevMessages,
            {
              id: `error-${Date.now()}`,
              text: 'Failed to generate search term suggestions.',
              sender: 'bot',
              error: true,
            },
          ]);
          setSuggestedTerms([]);
        }
      } else {
        setMessages(prevMessages => [
          ...prevMessages,
          {
            id: `error-${Date.now()}`,
            text: 'Failed to generate homework text. Please try again.',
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
          id: `error-${Date.now()}`,
          text: error.message || 'An error occurred while generating the text.', // Display the actual error message
          sender: 'bot',
          error: true, // Flag the message as an error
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

        if (searchTermSuggestions) {
          setSuggestedTerms(searchTermSuggestions.suggestedSearchTerms);
        } else {
          setSuggestedTerms([]); // Clear suggestions in case of error
          setMessages(prevMessages => [  // Display the error message in the chat UI
            ...prevMessages,
            {
              id: `error-${Date.now()}`,
              text: 'Failed to generate search term suggestions.',
              sender: 'bot',
              error: true,
            },
          ]);
        }
      } catch (error: any) {
        console.error('Error generating suggestions:', error);
        setSuggestedTerms([]); // Clear suggestions in case of error
        setMessages(prevMessages => [  // Display the error message in the chat UI
          ...prevMessages,
          {
            id: `error-${Date.now()}`,
            text: error.message || 'An error occurred while generating suggestions.',
            sender: 'bot',
            error: true,
          },
        ]);
      }
    } else {
      setSuggestedTerms([]); // Clear suggestions if the input is empty
    }
  };

  const handleSuggestionClick = (term: string) => {
    handleGenerateText(term);
  };

  const botAvatar = (
    <Avatar>
      <AvatarImage src={BOT_AVATAR_URL} alt="AI Avatar" />
      <AvatarFallback>
        <Lightbulb className="h-4 w-4 text-primary-foreground" />
      </AvatarFallback>
    </Avatar>
  );

  const userAvatar = (
    <Avatar>
      <AvatarImage src={USER_AVATAR_URL} alt="User Avatar" />
      <AvatarFallback>
        <Book className="h-4 w-4 text-primary-foreground" />
      </AvatarFallback>
    </Avatar>
  );

  return (
    <motion.div
      className="flex flex-col items-center justify-start min-h-screen py-8 bg-background"
      variants={fadeInVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      <h1 className="text-3xl font-bold mb-8 text-foreground">
        Homework Helper <Search className="inline-block h-6 w-6" />
      </h1>

      <div className="w-full max-w-3xl flex flex-col space-y-6">
        {suggestedTerms.length > 0 && (
          <div className="flex flex-wrap justify-start gap-2 mb-4">
            {suggestedTerms.map((term, index) => (
              <Badge
                key={index}
                className="bg-accent text-accent-foreground rounded-full px-4 py-2 text-sm font-semibold cursor-pointer hover:opacity-90 transition-opacity"
                onClick={() => handleSuggestionClick(term)}
              >
                {term}
              </Badge>
            ))}
          </div>
        )}

        <Card className="rounded-2xl shadow-lg">
          <CardContent className="p-8">
            <ScrollArea className="h-[500px] w-full rounded-md" ref={scrollAreaRef}>
              <div className="flex flex-col space-y-5">
                {messages.map(message => (
                  <motion.div
                    key={message.id}
                    className={`flex items-start space-x-4 ${
                      message.sender === 'user' ? 'justify-end' : 'justify-start'
                    }`}
                    variants={fadeInVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                  >
                    {message.sender === 'bot' && botAvatar}
                    <div
                      className={`rounded-xl p-4 text-sm break-words shadow-md ${
                        message.sender === 'user'
                          ? 'bg-primary text-primary-foreground'
                          : message.error // Apply destructive style if it's an error message
                            ? 'bg-destructive text-destructive-foreground'
                            : 'bg-secondary text-secondary-foreground'
                      }`}
                    >
                      {message.sender === 'user' ? (
                        message.text
                      ) : (
                        <div>{formatBotMessage(message.text)}</div>
                      )}
                    </div>
                    {message.sender === 'user' && userAvatar}
                  </motion.div>
                ))}
                {isLoading && (
                  <div className="flex items-center space-x-4 justify-start">
                    {botAvatar}
                    <div className="rounded-xl p-4 text-sm bg-secondary text-secondary-foreground shadow-md">
                      Generating...
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        <PromptInput
          onGenerateText={handleGenerateText}
          onInputChange={handleInputChange}
        />
      </div>
    </motion.div>
  );
}
