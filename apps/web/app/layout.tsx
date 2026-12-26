import type { Metadata, Viewport } from 'next'
import './globals.css'
import './auth.css'
import './auth-password.css'

export const metadata: Metadata = {
  title: 'SmartBuilder — Mobile CI/CD',
  description: 'Build, test, and ship mobile apps with SmartBuilder.',
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }],
    shortcut: '/icon.svg',
  },
}

export const viewport: Viewport = {
  themeColor: '#101317',
  colorScheme: 'dark',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="bg-background" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: "try{var t=localStorage.getItem('smartbuilder_theme');if(t==='light'||t==='dark'){document.documentElement.dataset.theme=t;}}catch(e){}",
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  )
}
