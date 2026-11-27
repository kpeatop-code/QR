import { useCallback, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  FileUp,
  FolderArchive,
  Maximize2,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ImportModal } from './components/ImportModal';
import { QrModal } from './components/QrModal';
import type { VpnProfile } from './types/vpn';
import {
  downloadDataUrl,
  downloadOfflineHtml,
  downloadZipBundle,
  sanitizeFilename,
} from './utils/exportBundle';
import { generateProfilesWithQr, parseVpnText } from './utils/vpnParser';

export function App() {
  const [profiles, setProfiles] = useState<VpnProfile[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeModalIndex, setActiveModalIndex] = useState<number | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isExportingZip, setIsExportingZip] = useState(false);
  const [isExportingHtml, setIsExportingHtml] = useState(false);
  const [inlineDraft, setInlineDraft] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const inlineFileInputRef = useRef<HTMLInputElement | null>(null);

  const inlineDetectedCount = useMemo(() => {
    if (!inlineDraft.trim()) return 0;
    return parseVpnText(inlineDraft).length;
  }, [inlineDraft]);

  const loadFromRawText = useCallback(async (rawText: string) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const generated = await generateProfilesWithQr(rawText);
      if (generated.length === 0) {
        setLoadError('Не найдено ни одной ссылки формата vless://, vmess://, trojan://, ss:// или happ://.');
        return;
      }
      setProfiles(generated);
      setSearchQuery('');
      setActiveModalIndex(null);
    } catch {
      setLoadError('Не удалось сгенерировать QR-коды из переданных ссылок.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleInlineFile = async (file: File) => {
    setLoadError(null);
    try {
      const text = await file.text();
      setInlineDraft(text);
      await loadFromRawText(text);
    } catch {
      setLoadError('Не удалось прочитать выбранный файл.');
    }
  };

  const handleInlineFileInput = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    await handleInlineFile(file);
    event.target.value = '';
  };

  const handleDrop = async (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      await handleInlineFile(file);
    }
  };

  const filteredProfiles = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return profiles;
    return profiles.filter(
      (item) =>
        item.name.toLowerCase().includes(query) ||
        item.tag.toLowerCase().includes(query) ||
        item.uuid.toLowerCase().includes(query) ||
        item.host.toLowerCase().includes(query)
    );
  }, [profiles, searchQuery]);

  const protocolSummary = useMemo(() => {
    if (profiles.length === 0) return '';
    const first = profiles[0];
    return [first.protocol, first.transport, first.security].filter(Boolean).join(' · ');
  }, [profiles]);

  const handleCopyLink = useCallback(async (profile: VpnProfile) => {
    try {
      await navigator.clipboard.writeText(profile.link);
      setCopiedId(profile.id);
      setTimeout(() => {
        setCopiedId((current) => (current === profile.id ? null : current));
      }, 1500);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = profile.link;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedId(profile.id);
      setTimeout(() => {
        setCopiedId((current) => (current === profile.id ? null : current));
      }, 1500);
    }
  }, []);

  const handleDownloadZip = async () => {
    if (profiles.length === 0 || isExportingZip) return;
    setIsExportingZip(true);
    try {
      await downloadZipBundle(profiles);
    } finally {
      setIsExportingZip(false);
    }
  };

  const handleDownloadHtml = async () => {
    if (profiles.length === 0 || isExportingHtml) return;
    setIsExportingHtml(true);
    try {
      await downloadOfflineHtml(profiles);
    } finally {
      setIsExportingHtml(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="min-w-0">
            <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
              VPN QR — Генератор QR-кодов
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
              {profiles.length > 0
                ? `Профилей: ${profiles.length}${protocolSummary ? ` · ${protocolSummary}` : ''}`
                : 'Локальная генерация QR-кодов в браузере без отправки ключей на сервер'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsImportOpen(true)}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <Upload className="h-3.5 w-3.5" />
              Загрузить / вставить
            </button>

            <button
              type="button"
              onClick={handleDownloadHtml}
              disabled={profiles.length === 0 || isExportingHtml}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <FileCode2 className="h-3.5 w-3.5" />
              {isExportingHtml ? 'Сохранение...' : 'Скачать HTML'}
            </button>

            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={profiles.length === 0 || isExportingZip}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <FolderArchive className="h-3.5 w-3.5" />
              {isExportingZip ? 'Сборка ZIP...' : `Скачать ZIP (${profiles.length})`}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {profiles.length > 0 && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full max-w-sm">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Поиск по имени, UUID или серверу..."
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-9 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Сбросить поиск"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-4 text-xs text-slate-500 tabular-nums">
              <span>
                Показано {filteredProfiles.length} из {profiles.length}
              </span>
              <button
                type="button"
                onClick={() => {
                  setProfiles([]);
                  setSearchQuery('');
                  setActiveModalIndex(null);
                  setInlineDraft('');
                }}
                className="inline-flex items-center gap-1 font-medium text-slate-500 transition-colors hover:text-red-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Очистить
              </button>
            </div>
          </div>
        )}

        {loadError && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={() => setLoadError(null)}
              className="rounded-lg border border-red-200 bg-white px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
            >
              Скрыть
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="flex flex-col rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="flex items-center justify-between">
                  <div className="h-5 w-20 animate-pulse rounded bg-slate-200" />
                  <div className="h-4 w-8 animate-pulse rounded bg-slate-100" />
                </div>
                <div className="mt-1.5 h-3.5 w-36 animate-pulse rounded bg-slate-100" />
                <div className="mt-4 aspect-square w-full animate-pulse rounded-lg bg-slate-100" />
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="h-9 animate-pulse rounded-lg bg-slate-100" />
                  <div className="h-9 animate-pulse rounded-lg bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : profiles.length === 0 ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`mx-auto max-w-3xl rounded-2xl border bg-white p-6 transition-colors sm:p-8 ${
              isDragging ? 'border-slate-900 bg-slate-50' : 'border-slate-200'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <h2 className="text-base font-semibold text-slate-900 sm:text-lg">
                  Загрузите файл `.txt` или вставьте ссылки VPN
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Поддерживаются <span className="font-mono text-xs">vless://</span>,{' '}
                  <span className="font-mono text-xs">vmess://</span>,{' '}
                  <span className="font-mono text-xs">trojan://</span>,{' '}
                  <span className="font-mono text-xs">ss://</span> и{' '}
                  <span className="font-mono text-xs">happ://</span>.
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                Работает оффлайн в браузере
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={inlineFileInputRef}
                  type="file"
                  accept=".txt,.conf,.list,text/plain"
                  className="hidden"
                  onChange={handleInlineFileInput}
                />
                <button
                  type="button"
                  onClick={() => inlineFileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                >
                  <FileUp className="h-4 w-4" />
                  Выбрать файл vpn_20_users.txt
                </button>
                <span className="text-xs text-slate-400">или перетащите файл сюда</span>
              </div>

              <span className="text-xs font-medium text-slate-500 tabular-nums">
                Распознано ссылок: {inlineDetectedCount}
              </span>
            </div>

            <textarea
              value={inlineDraft}
              onChange={(e) => {
                setInlineDraft(e.target.value);
                if (loadError) setLoadError(null);
              }}
              placeholder={'user1:\nvless://...\n\nuser2:\nvless://...'}
              rows={9}
              className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
            />

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Ключи обрабатываются только на вашем устройстве — ни один запрос не уходит на сервер.
              </p>
              <button
                type="button"
                onClick={() => void loadFromRawText(inlineDraft)}
                disabled={inlineDetectedCount === 0}
                className="rounded-lg bg-slate-900 px-5 py-2.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Сгенерировать QR ({inlineDetectedCount})
              </button>
            </div>
          </div>
        ) : filteredProfiles.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
            <h2 className="text-base font-semibold text-slate-900">Ничего не найдено</h2>
            <p className="mt-1 text-sm text-slate-500">
              По запросу «{searchQuery}» нет подходящих профилей.
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-4 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Сбросить поиск
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredProfiles.map((profile, filteredIndex) => {
              const isCopied = copiedId === profile.id;
              const shortUuid = profile.uuid ? `${profile.uuid.slice(0, 8)}…` : profile.tag;
              const serverLabel =
                profile.host && profile.port ? `${profile.host}:${profile.port}` : profile.host;
              const pngName = `${sanitizeFilename(profile.name, profile.index)}.png`;

              return (
                <article
                  key={profile.id}
                  className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="truncate text-base font-semibold text-slate-900">
                      {profile.name}
                    </h2>
                    <span className="shrink-0 font-mono text-xs text-slate-400 tabular-nums">
                      #{String(profile.index).padStart(2, '0')}
                    </span>
                  </div>

                  <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500 tabular-nums">
                    {serverLabel ? `${serverLabel} · ${shortUuid}` : shortUuid}
                  </p>

                  <button
                    type="button"
                    onClick={() => setActiveModalIndex(filteredIndex)}
                    title="Увеличить QR-код для сканирования"
                    className="group relative mt-3.5 flex aspect-square w-full items-center justify-center rounded-lg border border-slate-100 bg-white p-3 transition-colors hover:border-slate-300"
                  >
                    <img
                      src={profile.qrDataUrl}
                      alt={`QR-код для ${profile.name}`}
                      className="h-full w-full object-contain select-none"
                    />
                    <span className="pointer-events-none absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white/95 px-2 py-1 text-[11px] font-medium text-slate-600 opacity-0 transition-opacity group-hover:opacity-100">
                      <Maximize2 className="h-3 w-3" />
                      Увеличить
                    </span>
                  </button>

                  <div className="mt-3.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyLink(profile)}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                        isCopied
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {isCopied ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {isCopied ? 'Скопировано' : 'Ссылка'}
                    </button>

                    <button
                      type="button"
                      onClick={() => downloadDataUrl(profile.qrDataUrl, pngName)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      PNG
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <QrModal
        profiles={filteredProfiles}
        activeIndex={activeModalIndex}
        copiedId={copiedId}
        onClose={() => setActiveModalIndex(null)}
        onSelectIndex={setActiveModalIndex}
        onCopy={(profile) => void handleCopyLink(profile)}
      />

      <ImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onApplyText={loadFromRawText}
      />
    </div>
  );
}

export default App;
