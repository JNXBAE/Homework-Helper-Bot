'use client';

import {useState, useEffect} from 'react'; // Import useEffect
import {Button} from '@/components/ui/button';
import {Textarea} from '@/components/ui/textarea';
import {Card, CardContent} from '@/components/ui/card';
import {motion} from 'framer-motion';
import {Send} from 'lucide-react';

type PromptInputProps = {
  currentValue: string; // New prop for controlled input
  onGenerateText: (text: string) => void;
  onInputChange: (text: string) => void;
  isLoading: boolean; // New prop for loading state
};

const fadeInVariants = {
  initial: {opacity: 0},
  animate: {opacity: 1, transition: {duration: 0.5}},
  exit: {opacity: 0, transition: {duration: 0.3}},
};

export const PromptInput: React.FC<PromptInputProps> = ({
  currentValue,
  onGenerateText,
  onInputChange,
  isLoading, // Destructure isLoading
}) => {
  // Local state is still needed for immediate input feedback if desired,
  // but we synchronize it with the currentValue prop.
  const [localPrompt, setLocalPrompt] = useState<string>(currentValue);

  // Sync local state when the external currentValue changes
  useEffect(() => {
    setLocalPrompt(currentValue);
  }, [currentValue]);

  const handleInputChange = (
    event: React.ChangeEvent<HTMLTextAreaElement>
  ) => {
    const text = event.target.value;
    setLocalPrompt(text); // Update local state immediately
    onInputChange(text); // Notify parent component
  };

  const handleGenerate = () => {
    if (localPrompt.trim() !== '' && !isLoading) { // Check isLoading
      onGenerateText(localPrompt);
      // Clearing the input is now handled by the parent setting `currentValue` to ''
      // setLocalPrompt(''); // Don't clear local state directly
      // onInputChange(''); // Don't call this here, parent controls clearing
    }
  };

  return (
    <motion.div
      className="w-full"
      variants={fadeInVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      <Card className="w-full rounded-2xl shadow-lg">
        <CardContent className="p-6">
          <div className="flex flex-col items-center justify-center w-full">
            <Textarea
              placeholder="Enter your message here..."
              className="w-full mb-4 rounded-md shadow-sm text-lg"
              style={{minHeight: '120px'}}
              value={localPrompt} // Use localPrompt for the value
              onChange={handleInputChange}
              onKeyDown={event => {
                if (event.key === 'Enter' && !event.shiftKey && !isLoading) { // Check isLoading
                  event.preventDefault();
                  handleGenerate();
                }
              }}
              disabled={isLoading} // Disable textarea when loading
            />
            <Button
              onClick={handleGenerate}
              className="bg-primary text-primary-foreground hover:bg-primary/80 rounded-full px-8 py-3 font-semibold text-lg"
              disabled={isLoading || localPrompt.trim() === ''} // Disable button when loading or input is empty
            >
              {isLoading ? 'Sending...' : 'Send'} {/* Change button text */}
              {!isLoading && <Send className="inline-block h-5 w-5 ml-2" />}
            </Button>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
};
