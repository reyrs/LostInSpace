import './globals.css'

export const metadata = {
  title: 'Lost in Space',
  description: 'Collect 5 spaceship parts and escape!',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <script dangerouslySetInnerHTML={{__html:'window.addEventListener("error",function(e){if(e.error instanceof DOMException&&e.error.name==="DataCloneError"&&e.message&&e.message.includes("PerformanceServerTiming")){e.stopImmediatePropagation();e.preventDefault()}},true);'}} />
      </head>
      <body className="overflow-hidden">
        {children}
      </body>
    </html>
  )
}
