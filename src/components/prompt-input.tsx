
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
      // Optionally clear input after sending
      // setLocalPrompt('');
      // onInputChange(''); // Notify parent if clearing
    }
  };

   // Auto-resize textarea
   const textareaRef = useRef<HTMLTextAreaElement>(null);
   useEffect(() => {
     if (textareaRef.current) {
       textareaRef.current.style.height = 'auto'; // Reset height
       textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`; // Set to scroll height
     }
   }, [localPrompt]);


  return (
    <div className="w-full">
      <Card className="w-full rounded-xl shadow-lg bg-gradient-to-b from-neutral-800 to-neutral-900 border border-amber-700/50">
        <CardContent className="p-3"> {/* Slightly reduced padding */}
          <div className="flex items-end space-x-2 w-full"> {/* Align items to end for button */}
            <Textarea
              ref={textareaRef} // Add ref for auto-resizing
              placeholder="Ask your question..."
              className="flex-grow resize-none rounded-lg shadow-inner text-sm bg-input border-border focus:border-primary focus:ring-1 focus:ring-primary text-amber-50 placeholder:text-amber-200/50" // Adjusted styling for gold theme
              rows={1} // Start with 1 row, auto-expand
              style={{minHeight: '40px', maxHeight: '150px', overflowY: 'auto'}} // Control min/max height and add scroll
              value={localPrompt}
              onChange={handleInputChange}
              onKeyDown={event => {
                if (event.key === 'Enter' && !event.shiftKey && !isLoading) {
                  event.preventDefault();
                  handleGenerate();
                }
              }}
              disabled={isLoading}
            />
            <Button
              onClick={handleGenerate}
              className="bg-amber-600 text-amber-950 hover:bg-amber-500 rounded-lg px-4 py-2 h-[40px] shrink-0 transition-colors duration-200 ease-in-out disabled:bg-amber-700/50 disabled:text-amber-950/70" // Adjusted styling & height for gold theme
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

// Add useRef import
import { useRef } from 'react';
