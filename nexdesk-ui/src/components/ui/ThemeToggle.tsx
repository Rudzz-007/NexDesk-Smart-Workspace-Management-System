import { Moon, Sun } from 'lucide-react'
import { useState } from 'react'

export function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'night')
  const label = dark ? 'Switch to light mode' : 'Switch to night mode'
  function toggle() {
    const value = dark ? 'light' : 'night'
    document.documentElement.dataset.theme = value
    setDark(!dark)
    try { localStorage.setItem('nexdesk-theme', value) } catch { /* Private browsing */ }
  }
  return <button type="button" className="theme-switch" aria-label={label} title={label} onClick={toggle}>
    {dark ? <Sun size={19}/> : <Moon size={19}/>}
  </button>
}
