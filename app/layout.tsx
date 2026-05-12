import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'lubriTest — Registrá el pedido en campo. Llegás a casa y ya está.',
  description:
    'lubriTest registra pedidos de lubricantes en campo en el mismo tiempo que tu cuaderno — sin re-digitación nocturna, sin errores de tipeo, sin noches frente al ERP.',
  openGraph: {
    title: 'lubriTest — Sin más noches re-digitando pedidos',
    description:
      'Para asesores de lubricantes en Lima. Registrá el pedido con el cliente. Llegás a casa y ya está en el back-office.',
    type: 'website',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  )
}
