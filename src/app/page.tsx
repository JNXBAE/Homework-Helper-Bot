'use client';

import {useState} from 'react';

import {TextDisplay} from '@/components/text-display';
import {PromptInput} from '@/components/prompt-input';

export default function Home() {
  const [generatedText, setGeneratedText] = useState<string>('');

  const handleGenerateText = (text: string) => {
    setGeneratedText(text);
  };

  return (
    <div className="flex flex-col items-center justify-start min-h-screen py-2 bg-background">
      <h1 className="text-2xl font-bold mb-4">Homework Helper</h1>
      <PromptInput onGenerateText={handleGenerateText} />
      <TextDisplay text={generatedText} />
    </div>
  );
}
