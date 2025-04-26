'use client';

import {useState} from 'react';
import {Button} from '@/components/ui/button';
import {Textarea} from '@/components/ui/textarea';
import {Card, CardContent} from "@/components/ui/card";

type PromptInputProps = {
  onGenerateText: (text: string) => void;
};

export const PromptInput: React.FC<PromptInputProps> = ({
  onGenerateText,
}) => {
  const [prompt, setPrompt] = useState<string>('');

  const handleInputChange = (
    event: React.ChangeEvent<HTMLTextAreaElement>
  ) => {
    setPrompt(event.target.value);
  };

  const handleGenerate = () => {
    if (prompt.trim() !== '') {
      onGenerateText(prompt);
      setPrompt('');
    }
  };

  return (
    <Card className="w-full rounded-xl shadow-md">
      <CardContent className="p-4">
        <div className="flex flex-col items-center justify-center w-full">
          <Textarea
            placeholder="Enter your message here..."
            className="w-full mb-3 rounded-md shadow-sm"
            value={prompt}
            onChange={handleInputChange}
            onKeyDown={event => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                handleGenerate();
              }
            }}
          />
          <Button
            onClick={handleGenerate}
            className="bg-primary text-primary-foreground hover:bg-primary/80 rounded-full px-6 py-2 font-semibold"
          >
            Send
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};
