import { Outlet } from 'react-router'

/** Figma 1·Kirish / 2·Parol: a single centered card on the muted background; the card itself
 * carries the brand lockup and the language toggle. */
export function AuthLayout() {
  return (
    <div className="bg-muted flex min-h-svh items-center justify-center p-4">
      <div className="w-full max-w-[440px]">
        <Outlet />
      </div>
    </div>
  )
}
