import {useState} from 'react';
import {Button} from '@/components/ui/button';
import {Textarea} from '@/components/ui/textarea';
import {generateHomeworkText} from '@/ai/flows/generate-homework-text';

type PromptInputProps = {
  onGenerateText: (text: string) => void;
};

export const PromptInput: React.FC<PromptInputProps> = ({
  onGenerateText,
}) => {
  const [prompt, setPrompt] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);

  const handleInputChange = (
    event: React.ChangeEvent<HTMLTextAreaElement>
  ) => {
    setPrompt(event.target.value);
  };

  const handleGenerate = async () => {
    setIsLoading(true);
    try {
      const result = await generateHomeworkText({prompt});
      onGenerateText(result.generatedText);
    } catch (error) {
      console.error('Error generating text:', error);
      onGenerateText('An error occurred while generating the text.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center w-full max-w-2xl">
      <Textarea
        placeholder="Enter your homework prompt here..."
        className="w-full mb-4"
        value={prompt}
        onChange={handleInputChange}
      />
      <Button
        onClick={handleGenerate}
        disabled={isLoading}
        className="bg-accent text-accent-foreground hover:bg-accent/80"
      >
        {isLoading ? 'Generating...' : 'Generate'}
      </Button>
    </div>
  );
};
