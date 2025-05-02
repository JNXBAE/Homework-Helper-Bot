import type {Metadata} from 'next';
import { Inter } from 'next/font/google'; // Using Inter font
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans', // Assign to a CSS variable
});


export const metadata: Metadata = {
  title: 'AI Chat Assistant', // Updated title
  description: 'An intelligent AI chat assistant built with Next.js and Genkit', // Updated description
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark"> {/* Optionally force dark mode */}
      <body className={`${inter.variable} font-sans antialiased bg-background text-foreground`}> {/* Apply font variable */}
        {children}
      </body>
    </html>
  );
}
