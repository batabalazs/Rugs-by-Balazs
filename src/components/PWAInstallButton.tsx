import { useState } from 'react';
import { Download, Share2, X, Check } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'card';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (variant === 'card') {
    return (
      <section className="bg-surface-low border border-outline-variant/40 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1 min-w-0">
          <h2 className="font-headline text-[16px] font-semibold text-on-surface">
            Telepíthető béta alkalmazás
          </h2>
          <p className="text-sm text-on-surface-variant max-w-xl">
            {isInstalled
              ? 'A Rugs by Balázs alkalmazás már telepítve van ezen az eszközön önálló ablakban.'
              : 'Telepítsd a műhely alkalmazást asztalra, tabletre vagy telefonra offline gyorsítótárral és önálló ablakkal.'}
          </p>
        </div>

        {isInstalled ? (
          <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-accent-emerald-soft text-accent-emerald border border-accent-emerald/30 text-sm font-medium whitespace-nowrap">
            <Check className="w-4 h-4" />
            Telepítve
          </span>
        ) : isInstallable ? (
          <button
            type="button"
            onClick={install}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent-sky text-surface-lowest font-semibold text-sm hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Béta telepítése
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent-sky-soft text-primary border border-accent-sky/30 font-medium text-sm hover:bg-surface-high transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Telepítési útmutató
          </button>
        )}

        {showGuide && (
          <InstallGuideModal isIOS={isIOS} onClose={() => setShowGuide(false)} />
        )}
      </section>
    );
  }

  // Header variant: suppress when already running in standalone mode
  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-accent-sky-soft text-primary border border-accent-sky/30 text-xs font-medium hover:bg-surface-high transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5" />
        Telepítés
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-accent-sky-soft text-primary border border-accent-sky/30 text-xs font-medium hover:bg-surface-high transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Share2 className="w-3.5 h-3.5" />
          Telepítés
        </button>
        {showGuide && (
          <InstallGuideModal isIOS={true} onClose={() => setShowGuide(false)} />
        )}
      </>
    );
  }

  return null;
}

function InstallGuideModal({ isIOS, onClose }: { isIOS: boolean; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md rounded-2xl bg-surface-low border border-outline-variant/50 shadow-2xl p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-headline text-lg font-semibold text-on-surface">
            {isIOS ? 'Telepítés iPhone / iPad eszközre' : 'Telepítés böngészőből'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Bezárás"
            className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isIOS ? (
          <ol className="text-sm text-on-surface-variant flex flex-col gap-2 list-decimal pl-5">
            <li>Nyisd meg a Safariban a lenti <strong>Megosztás</strong> gombot.</li>
            <li>Görgess le, és válaszd a <strong>Főképernyőhöz adás</strong> opciót.</li>
            <li>Koppints a <strong>Hozzáadás</strong> gombra a jobb felső sarokban.</li>
          </ol>
        ) : (
          <div className="text-sm text-on-surface-variant flex flex-col gap-2">
            <p>
              <strong>Chrome / Edge (Windows, Mac, Android):</strong> Kattints a címsor jobb szélén található telepítés ikonra, vagy a menüben az <em>„Alkalmazás telepítése”</em> pontra.
            </p>
            <p>
              Ha még az AI Studio előnézeti keretben nézed, először nyisd meg a közzétett / megosztott URL-t külön böngészőfülben (HTTPS), ott jelenik meg a natív telepítés ablak.
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-1 w-full py-2.5 rounded-xl bg-surface-container hover:bg-surface-high text-on-surface text-sm font-medium transition-colors cursor-pointer"
        >
          Bezárás
        </button>
      </div>
    </div>
  );
}
