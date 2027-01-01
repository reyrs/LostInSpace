import './globals.css'

export const metadata = {
  title: 'Lost in Space — 3D Survival Adventure',
  description: 'Crash-landed in Sector 7G. Salvage your ship across three hostile biomes, fight crawlers, drones, brutes and the Alien Overlord, and escape.',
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
