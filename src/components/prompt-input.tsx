'use client';

import {useState, useEffect} from 'react';
import {Button} from '@/components/ui/button';
import {Textarea} from '@/components/ui/textarea';
import {Card, CardContent} from '@/components/ui/card';
import {Send, Loader2} from 'lucide-react'; // Import Loader2 for loading state

type PromptInputProps = {
  currentValue: string;
  onGenerateText: (text: string) => void;
  onInputChange: (text: string) => void;
  isLoading: boolean;
};

export const PromptInput: React.FC<PromptInputProps> = ({
  currentValue,
  onGenerateText,
  onInputChange,
  isLoading,
}) => {
  const [localPrompt, setLocalPrompt] = useState<string>(currentValue);

  useEffect(() => {
    setLocalPrompt(currentValue);
  }, [currentValue]);

  const handleInputChange = (
    event: React.ChangeEvent<HTMLTextAreaElement>
  ) => {
    const text = event.target.value;
    setLocalPrompt(text);
    onInputChange(text);
  };

  const handleGenerate = () => {
    if (localPrompt.trim() !== '' && !isLoading) {
      onGenerateText(localPrompt);
    }
  };

  return (
    <div className="w-full">
      <Card className="w-full rounded-xl shadow-lg bg-card">
        <CardContent className="p-4"> {/* Reduced padding */}
          <div className="flex items-end space-x-2 w-full"> {/* Align items to end for button */}
            <Textarea
              placeholder="Ask your question..."
              className="flex-grow resize-none rounded-lg shadow-inner text-sm bg-input border-border focus:border-primary focus:ring-1 focus:ring-primary" // Adjusted styling
              rows={1} // Start with 1 row, auto-expand
              style={{minHeight: '40px', maxHeight: '150px'}} // Control min/max height
              value={localPrompt}
              onChange={handleInputChange}
              onKeyDown={event => {
                if (event.key === 'Enter' && !event.shiftKey && !isLoading) {
                  event.preventDefault();
                  handleGenerate();
                }
                 // Auto-resize textarea based on content
                 const target = event.target as HTMLTextAreaElement;
                 target.style.height = 'auto'; // Reset height
                 target.style.height = `${target.scrollHeight}px`; // Set to scroll height
              }}
              disabled={isLoading}
            />
            <Button
              onClick={handleGenerate}
              className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-lg px-4 py-2 h-[40px] shrink-0" // Adjusted styling & height
              disabled={isLoading || localPrompt.trim() === ''}
              aria-label={isLoading ? "Sending message" : "Send message"} // Accessibility
            >
              {isLoading ? (
                <Loader2 className="h-5 w-5 animate-spin" /> // Use Loader2 icon
              ) : (
                <Send className="h-5 w-5" />
              )}
              <span className="sr-only">{isLoading ? 'Sending...' : 'Send'}</span> {/* Screen reader text */}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
