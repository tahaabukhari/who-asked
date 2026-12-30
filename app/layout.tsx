import type { Metadata, Viewport } from 'next'
import { Bagel_Fat_One, Hanken_Grotesk } from 'next/font/google'
import type { ReactNode } from 'react'
import './globals.css'

const display = Bagel_Fat_One({ weight: '400', subsets: ['latin'], variable: '--font-display' })
const body = Hanken_Grotesk({ subsets: ['latin'], variable: '--font-body' })

export const metadata: Metadata = {
  title: { default: 'Who Asked?', template: '%s | Who Asked?' },
  description: 'A party quiz where your friends write the questions and you work out who asked.',
}

export const viewport: Viewport = { themeColor: '#ffcf33' }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  )
}
