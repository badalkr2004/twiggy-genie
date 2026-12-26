import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppProvider } from "@/components/app-provider";

export const metadata: Metadata = {
  title: "Twiggy Genie — Good food, delivered your way",
  description:
    "Order from restaurants near you. Tell us what you don't eat, and we'll keep it off your plate.",
  icons: {
    icon: "/twiggy-gennie-icon.svg",
    shortcut: "/twiggy-gennie-icon.svg",
    apple: "/twiggy-gennie-icon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        <TooltipProvider>
          <AppProvider>{children}</AppProvider>
        </TooltipProvider>
        <Script
          src="https://checkout.razorpay.com/v1/checkout.js"
          strategy="lazyOnload"
        />
      </body>
    </html>
  );
}
