type TextDisplayProps = {
  text: string;
};

export const TextDisplay: React.FC<TextDisplayProps> = ({text}) => {
  return (
    <div className="w-full max-w-2xl mt-4 p-4 border rounded-md shadow-sm bg-card text-card-foreground">
      <p className="text-sm">{text || 'Generated text will appear here.'}</p>
    </div>
  );
};
