import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'AURA — AI Smart Mirror', description: 'Your private, local AI mirror. Live camera and face and body tracking.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
