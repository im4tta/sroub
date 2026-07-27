import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "ស្រូប · Sroub",
  description: "A self-hosted YouTube channel & playlist archiver",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body>
        <div className="min-h-screen flex">
          <aside className="w-56 border-r border-base-border p-5 flex flex-col gap-6 shrink-0">
            <div>
              <div className="font-khmer text-2xl text-accent">ស្រូប</div>
              <div className="text-xs text-gray-500 tracking-wide">Sroub</div>
            </div>
            <nav className="flex flex-col gap-1 text-sm">
              <Link href="/" className="px-3 py-2 rounded-lg hover:bg-base-surface">
                Dashboard
              </Link>
              <Link href="/sources" className="px-3 py-2 rounded-lg hover:bg-base-surface">
                Sources
              </Link>
              <Link href="/settings" className="px-3 py-2 rounded-lg hover:bg-base-surface">
                Settings
              </Link>
            </nav>
            <div className="mt-auto text-xs text-gray-600">
              Neural Collective — tmeta.me
            </div>
          </aside>
          <main className="flex-1 p-8">{children}</main>
        </div>
      </body>
    </html>
  );
}
