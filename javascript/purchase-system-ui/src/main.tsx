import '@/styles/globals.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import { router } from '@/app/router'
import { initAuth } from '@/features/identity/services/auth.service'
import { Providers } from '@/shared/components/provider/Providers'

// Wire the API client's silent-refresh + session-expiry hooks before the app renders.
initAuth(() => {
  if (window.location.pathname !== '/sign-in') {
    window.location.assign('/sign-in')
  }
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Providers>
      <RouterProvider router={router} />
    </Providers>
  </StrictMode>,
)
