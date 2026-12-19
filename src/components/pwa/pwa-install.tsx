'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Check, Download, Share, Smartphone } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PwaContextValue {
  canPrompt: boolean;
  isInstalled: boolean;
  isIos: boolean;
  promptInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  openGuide: () => void;
}

const PwaContext = createContext<PwaContextValue>({
  canPrompt: false,
  isInstalled: false,
  isIos: false,
  promptInstall: async () => 'unavailable',
  openGuide: () => {},
});

function detectInstalled(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches ||
    nav.standalone === true
  );
}

function detectIos(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) && !('MSStream' in window);
}

/**
 * Quietly registers the service worker and exposes install state without
 * showing any pushy popups or interrupting banners.
 */
export function PwaProvider({ children }: { children: ReactNode }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    const initTimer = window.setTimeout(() => {
      setIsInstalled(detectInstalled());
      setIsIos(detectIos());
    }, 0);

    // Register minimal service worker (HTTPS or localhost)
    if (
      'serviceWorker' in navigator &&
      (window.location.protocol === 'https:' ||
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1')
    ) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
        // Non-fatal if browser blocks SW registration
      });
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setIsInstalled(true);
      setGuideOpen(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      window.clearTimeout(initTimer);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!deferredPrompt) return 'unavailable';
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
    return outcome;
  }, [deferredPrompt]);

  const openGuide = useCallback(() => {
    setGuideOpen(true);
  }, []);

  return (
    <PwaContext.Provider
      value={{
        canPrompt: Boolean(deferredPrompt),
        isInstalled,
        isIos,
        promptInstall,
        openGuide,
      }}
    >
      {children}

      <Dialog open={guideOpen} onOpenChange={setGuideOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Install GenZ Work OS</DialogTitle>
            <DialogDescription>
              Run it like a native app on your laptop or phone — no app store needed.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 text-sm">
            {isIos ? (
              <div className="bg-genz-stone/60 border-genz-border-subtle space-y-2 rounded-xl border p-4">
                <div className="text-genz-dark-text flex items-center gap-2 font-medium">
                  <Share className="text-genz-accent size-4" />
                  iPhone / iPad (Safari)
                </div>
                <ol className="text-genz-body-secondary list-decimal space-y-1 pl-5 text-xs leading-relaxed">
                  <li>Tap the Share button in Safari&apos;s toolbar.</li>
                  <li>Scroll down and tap &ldquo;Add to Home Screen&rdquo;.</li>
                  <li>Tap &ldquo;Add&rdquo; in the top-right corner.</li>
                </ol>
              </div>
            ) : (
              <div className="bg-genz-stone/60 border-genz-border-subtle space-y-2 rounded-xl border p-4">
                <div className="text-genz-dark-text flex items-center gap-2 font-medium">
                  <Download className="text-genz-accent size-4" />
                  Desktop (Chrome / Edge / Brave)
                </div>
                <p className="text-genz-body-secondary text-xs leading-relaxed">
                  Click the install icon in the right side of the browser address bar, or open the
                  browser menu and choose &ldquo;Install GenZ Work OS&rdquo;.
                </p>
              </div>
            )}

            <div className="bg-genz-stone/40 border-genz-border-subtle space-y-1.5 rounded-xl border p-3.5 text-xs">
              <div className="text-genz-dark-text flex items-center gap-2 font-medium">
                <Smartphone className="text-genz-muted size-3.5" />
                Android (Chrome / Edge)
              </div>
              <p className="text-genz-muted leading-relaxed">
                Open the browser menu (⋮) and tap &ldquo;Add to Home screen&rdquo; or &ldquo;Install
                app&rdquo;.
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </PwaContext.Provider>
  );
}

/**
 * Quiet profile-menu option — hidden automatically once already installed.
 */
export function InstallAppMenuItem() {
  const { canPrompt, isInstalled, promptInstall, openGuide } = useContext(PwaContext);
  if (isInstalled) return null;

  return (
    <DropdownMenuItem
      onSelect={(e) => {
        e.preventDefault();
        if (canPrompt) {
          void promptInstall();
        } else {
          openGuide();
        }
      }}
    >
      <Download className="size-4" />
      Install app
    </DropdownMenuItem>
  );
}

/**
 * Calm, discoverable install card for /settings.
 */
export function InstallAppCard() {
  const { canPrompt, isInstalled, isIos, promptInstall, openGuide } = useContext(PwaContext);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle>Desktop &amp; mobile app</CardTitle>
          {isInstalled ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <Check className="size-3.5" />
              Installed
            </span>
          ) : (
            <Smartphone className="text-genz-muted size-4" strokeWidth={1.75} />
          )}
        </div>
        <CardDescription>
          Optional — install GenZ Work OS to launch it directly from your dock, taskbar, or phone
          home screen.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center justify-between gap-3">
        {isInstalled ? (
          <p className="text-genz-muted text-xs">
            You&apos;re running GenZ Work OS as an installed app.
          </p>
        ) : canPrompt ? (
          <>
            <p className="text-genz-muted text-xs">Ready to install in one click on this device.</p>
            <Button size="sm" variant="outline" onClick={() => void promptInstall()}>
              <Download className="size-3.5" />
              Install GenZ Work OS
            </Button>
          </>
        ) : (
          <>
            <p className="text-genz-muted text-xs">
              {isIos
                ? 'On iPhone / iPad Safari: tap Share → Add to Home Screen.'
                : 'Install anytime from your browser address bar or menu.'}
            </p>
            <Button size="sm" variant="outline" onClick={openGuide}>
              <Download className="size-3.5" />
              How to install
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
