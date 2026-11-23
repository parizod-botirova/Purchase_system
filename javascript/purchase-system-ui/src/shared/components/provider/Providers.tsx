import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { Toaster } from 'sonner'
import '@/shared/i18n'
import { ChartThemeProvider } from '@/shared/components/charts/ChartThemeProvider'
import { ThemeProvider } from './theme-provider'

/** Composed once and mounted in main.tsx: i18n (side-effect import) → theme → query → toaster. */
export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { refetchOnWindowFocus: false, retry: 1 },
        },
      }),
  )

  return (
    <ThemeProvider defaultTheme="system">
      <QueryClientProvider client={queryClient}>
        <ChartThemeProvider>{children}</ChartThemeProvider>
        <Toaster richColors closeButton position="bottom-center" />
      </QueryClientProvider>
    </ThemeProvider>
  )
}
