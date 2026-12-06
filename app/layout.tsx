import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { getBusinessName } from "@/lib/settings";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

// Public pages are titled with the business name: "Northside Studio" on the booking page,
// "Your booking · Northside Studio" on a manage link. Admin pages set "Admin" themselves.
export async function generateMetadata(): Promise<Metadata> {
  const name = await getBusinessName();
  return { title: { default: name, template: `%s · ${name}` } };
}

// A normal web page: people must be able to zoom (spec section 4).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
