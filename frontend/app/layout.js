import "./globals.css";

export const metadata = {
  title: "Quiet Brew Shield",
  description: "4-minute calm window from timeline noise",
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
