import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { IconPickerProvider } from "@/context/icon-picker-context";
import { env } from "@/env";
import { ICONS } from "@/lib/const";
import { IconBrandGithub } from "justd-icons";
import type { Metadata } from "next";
import { Roboto } from "next/font/google";
import Link from "next/link";
import { NuqsAdapter } from "nuqs/adapters/next";
import { Suspense } from "react";

import "./globals.css";

const roboto = Roboto({
  subsets: ["latin"],
  variable: "--font-roboto",
  weight: ["100", "300", "400", "500", "700", "900"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Skill Icons Picker",
  description: "Icon picker tool for skillicons.dev.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${roboto.className} antialiased`}
      >
        <Suspense>
          <NuqsAdapter>
            <IconPickerProvider initialIcons={ICONS} initialFilteredIcons={ICONS}>
              <div className="max-w-screen-xl px-4 md:px-8 mx-auto mb-8">
                <header className="flex flex-row gap-4 justify-between items-center pt-4">
                  <div>
                    <Link href="/">
                      <h1 className="scroll-m-20 text-3xl font-extrabold tracking-tight lg:text-4xl">
                        Skill Icons Picker
                      </h1>
                    </Link>
                    <p className="leading-7 [&:not(:first-child)]:mt-6">
                      Icon picker tool for{" "}
                      <a
                        href={env.NEXT_PUBLIC_BASE_API_URL}
                        className="font-medium text-brand underline decoration-brand/40 underline-offset-4 transition-colors hover:text-brand-hover hover:decoration-brand focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        skillicons.dev
                      </a>
                      .
                    </p>
                  </div>
                  <div>
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button size="icon" asChild>
                            <a
                              href="https://github.com/Deri-Kurniawan/skill-icons-picker"
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <IconBrandGithub className="size-6" />
                              <span className="sr-only">GitHub Repository</span>
                            </a>
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>GitHub Repository</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                </header>

                {children}

                <footer>
                  <p className="mt-8">
                    Made by{" "}
                    <a
                      href="https://github.com/Deri-Kurniawan"
                      className="underline decoration-border underline-offset-4 transition-colors hover:text-brand hover:decoration-brand focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Deri Kurniawan
                    </a>
                    , simply because he needed it.
                  </p>
                </footer>
              </div>
            </IconPickerProvider>
          </NuqsAdapter>
        </Suspense>
      </body>
    </html>
  );
}
