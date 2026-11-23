import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

const STORAGE_KEY = 'ps_sidebar_collapsed'

interface SidebarState {
  collapsed: boolean
  toggle: () => void
}

const SidebarContext = createContext<SidebarState>({ collapsed: false, toggle: () => {} })

/** Shares the icon-rail collapse state between the header trigger and the sidebar. */
export function SidebarProvider({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === '1'
    } catch {
      return false
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0')
    } catch {
      /* private mode / blocked storage — collapse simply does not persist */
    }
  }, [collapsed])

  return (
    <SidebarContext.Provider value={{ collapsed, toggle: () => setCollapsed((c) => !c) }}>
      {children}
    </SidebarContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSidebar(): SidebarState {
  return useContext(SidebarContext)
}
