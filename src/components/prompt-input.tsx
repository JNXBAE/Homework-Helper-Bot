'use client';

import {useState} from 'react';
import {Button} from '@/components/ui/button';
import {Textarea} from '@/components/ui/textarea';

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
    <div className="flex flex-col items-center justify-center w-full max-w-2xl">
      <Textarea
        placeholder="Enter your message here..."
        className="w-full mb-4"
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
        className="bg-accent text-accent-foreground hover:bg-accent/80"
      >
        Send
      </Button>
    </div>
  );
};
