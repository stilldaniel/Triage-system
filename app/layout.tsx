import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Lead Triage', description: 'Reusable lead qualification and prioritization system' };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="en"><body>{children}</body></html>; }
