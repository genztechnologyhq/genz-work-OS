import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'GZ';
  if (parts.length === 1) return (parts[0] ?? 'GZ').slice(0, 2).toUpperCase();
  const first = parts[0]?.[0] ?? '';
  const last = parts[parts.length - 1]?.[0] ?? '';
  return `${first}${last}`.toUpperCase();
}

export function safeInternalRedirect(
  input: string | null | undefined,
  fallback = '/overview',
): string {
  if (!input) return fallback;
  // Strictly allow single-leading-slash relative paths (blocks //evil.com and schemes)
  if (!input.startsWith('/') || input.startsWith('//') || input.startsWith('/\\')) {
    return fallback;
  }
  return input;
}
