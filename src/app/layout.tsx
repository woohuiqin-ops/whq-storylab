import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "StoryLab by WHQ",
  description: "Plan, write and finish your own book, one chapter a week.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-cream text-stone-900">
        {children}
        <footer className="mt-auto border-t border-stone-200 py-6 text-center text-xs text-stone-500">
          © WHQ Learning Hub. All rights reserved.
        </footer>
      </body>
    </html>
  );
}
