import "@fontsource/funnel-display/700.css";
import "@fontsource/geist-mono/400.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "mgv", template: "%s · mgv" },
  description:
    "Motion graphics films made from your own web page, through your agent. Your page brings the material, you pick how each beat moves, and every film is checked before it renders.",
};

/** The phone's own bar takes the page's ground; `theme-toggle.tsx` keeps it on a change. */
export const viewport: Viewport = { themeColor: "#000000" };

// Apply the saved theme before first paint so it doesn't flash on load.
const themeScript = `try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t;if(t==="light")document.querySelector("meta[name=theme-color]")?.setAttribute("content","#ffffff")}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {/* TODO(brand): serve Satoshi locally once the usage license is settled. */}
        <link rel="preconnect" href="https://api.fontshare.com" />
        <link
          rel="stylesheet"
          href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,600,700&display=swap"
        />
      </head>
      <body>
        <a
          href="#main"
          className="fixed top-4 left-4 z-40 -translate-y-20 opacity-0 focus:opacity-100 rounded-full bg-accent px-5 py-3 text-label text-on-accent focus:translate-y-0"
        >
          Skip to the content
        </a>
        {children}
      </body>
    </html>
  );
}
