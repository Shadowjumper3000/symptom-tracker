import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "./globals.css";
import { PwaRegister } from "./PwaRegister";

export const metadata: Metadata = {
  title: "Health tracker",
  icons: { icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }, { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" }], apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Symptoms", statusBarStyle: "default" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1f5a3d", viewportFit: "cover" };
export const dynamic = "force-dynamic"; // per-request CSP nonce

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script nonce={nonce} dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem("nav-collapsed")==="1")document.documentElement.dataset.nav="collapsed"}catch(e){}` }} /></head>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <PwaRegister />
        <main id="main">{children}</main>
      </body>
    </html>
  );
}
