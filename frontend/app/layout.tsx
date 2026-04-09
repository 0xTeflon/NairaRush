import type { Metadata } from "next";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "NairaRush — Peer-to-Peer Payment Challenges on Monad",
  description:
    "Challenge your friends. Lock the stakes. Winner takes all. Settled on Monad in seconds.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
