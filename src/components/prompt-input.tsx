'use client';

import {useState} from 'react';
import {Button} from '@/components/ui/button';
import {Textarea} from '@/components/ui/textarea';
import {Card, CardContent} from '@/components/ui/card';
import {motion} from 'framer-motion';
import {Send} from 'lucide-react';

type PromptInputProps = {
  onGenerateText: (text: string) => void;
  onInputChange: (text: string) => void;
};

const fadeInVariants = {
  initial: {opacity: 0},
  animate: {opacity: 1, transition: {duration: 0.5}},
  exit: {opacity: 0, transition: {duration: 0.3}},
};

export const PromptInput: React.FC<PromptInputProps> = ({
  onGenerateText,
  onInputChange,
}) => {
  const [prompt, setPrompt] = useState<string>('');

  const handleInputChange = (
    event: React.ChangeEvent<HTMLTextAreaElement>
  ) => {
    const text = event.target.value;
    setPrompt(text);
    onInputChange(text); // Call the onInputChange prop
  };

  const handleGenerate = () => {
    if (prompt.trim() !== '') {
      onGenerateText(prompt);
      setPrompt('');
      onInputChange(''); // Clear suggestions after sending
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
              className="bg-primary text-primary-foreground hover:bg-primary/80 rounded-full px-8 py-3 font-semibold text-lg"
            >
              Send <Send className="inline-block h-5 w-5 ml-2" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
};
