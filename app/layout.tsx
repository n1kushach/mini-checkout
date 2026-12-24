import './globals.css';

export const metadata = { title: 'Mini checkout' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
