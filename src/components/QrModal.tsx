import { useEffect } from 'react';
import { Check, ChevronLeft, ChevronRight, Copy, Download, X } from 'lucide-react';
import type { VpnProfile } from '../types/vpn';
import { downloadDataUrl, sanitizeFilename } from '../utils/exportBundle';

interface QrModalProps {
  profiles: VpnProfile[];
  activeIndex: number | null;
  copiedId: string | null;
  onClose: () => void;
  onSelectIndex: (index: number) => void;
  onCopy: (profile: VpnProfile) => void;
}

export function QrModal({
  profiles,
  activeIndex,
  copiedId,
  onClose,
  onSelectIndex,
  onCopy,
}: QrModalProps) {
  const isOpen = activeIndex !== null && profiles[activeIndex] !== undefined;
  const profile = isOpen && activeIndex !== null ? profiles[activeIndex] : null;

  useEffect(() => {
    if (!isOpen || activeIndex === null) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      } else if (event.key === 'ArrowLeft' && activeIndex > 0) {
        onSelectIndex(activeIndex - 1);
      } else if (event.key === 'ArrowRight' && activeIndex < profiles.length - 1) {
        onSelectIndex(activeIndex + 1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, activeIndex, profiles.length, onClose, onSelectIndex]);

  if (!isOpen || !profile || activeIndex === null) {
    return null;
  }

  const isCopied = copiedId === profile.id;
  const hasPrev = activeIndex > 0;
  const hasNext = activeIndex < profiles.length - 1;
  const filename = `${sanitizeFilename(profile.name, profile.index)}.png`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 tabular-nums">
              <span>
                {activeIndex + 1} из {profiles.length}
              </span>
              {profile.protocol && (
                <>
                  <span>·</span>
                  <span>
                    {[profile.protocol, profile.transport, profile.security]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </>
              )}
            </div>
            <h2
              id="qr-modal-title"
              className="mt-1 truncate text-xl font-semibold tracking-tight text-slate-900"
            >
              {profile.name}
            </h2>
            <p className="mt-0.5 truncate font-mono text-xs text-slate-500">
              {profile.host && profile.port ? `${profile.host}:${profile.port}` : profile.tag}
              {profile.sni ? ` · SNI ${profile.sni}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно"
            className="rounded-lg border border-slate-200 p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 flex flex-col items-center">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <img
              src={profile.qrDataUrl}
              alt={`QR-код ${profile.name}`}
              className="h-64 w-64 select-none sm:h-72 sm:w-72"
            />
          </div>
          <p className="mt-2.5 text-xs text-slate-500">
            Наведите камеру в приложении Happ, v2rayNG или Streisand
          </p>
        </div>

        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="max-h-20 overflow-y-auto break-all font-mono text-[11px] leading-relaxed text-slate-700">
            {profile.link}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => hasPrev && onSelectIndex(activeIndex - 1)}
              disabled={!hasPrev}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              Назад
            </button>
            <button
              type="button"
              onClick={() => hasNext && onSelectIndex(activeIndex + 1)}
              disabled={!hasNext}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Далее
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onCopy(profile)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                isCopied
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {isCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {isCopied ? 'Скопировано' : 'Копировать'}
            </button>
            <button
              type="button"
              onClick={() => downloadDataUrl(profile.qrDataUrl, filename)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              Скачать PNG
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
