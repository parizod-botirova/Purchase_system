import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Merge Tailwind classes with conditional support (clsx) and conflict resolution (twMerge). */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
