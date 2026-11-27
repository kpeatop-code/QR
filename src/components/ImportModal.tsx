import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { FileUp, X } from 'lucide-react';
import { parseVpnText } from '../utils/vpnParser';

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyText: (rawText: string) => Promise<void>;
}

export function ImportModal({
  isOpen,
  onClose,
  onApplyText,
}: ImportModalProps) {
  const [draftText, setDraftText] = useState('');
  const [isApplying, setIsApplying] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const detectedCount = useMemo(() => {
    if (!draftText.trim()) return 0;
    return parseVpnText(draftText).length;
  }, [draftText]);

  if (!isOpen) return null;

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setFileError(null);

    try {
      const content = await file.text();
      setDraftText(content);
    } catch {
      setFileError('Не удалось прочитать выбранный файл.');
    } finally {
      event.target.value = '';
    }
  };

  const handleApply = async () => {
    if (detectedCount === 0) {
      setFileError('Не найдено ни одной ссылки формата vless://, vmess://, trojan://, ss:// или happ://.');
      return;
    }
    setFileError(null);
    setIsApplying(true);
    try {
      await onApplyText(draftText);
      setDraftText('');
      onClose();
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 id="import-modal-title" className="text-lg font-semibold text-slate-900">
              Загрузить или вставить ссылки
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Всё обрабатывается локально в браузере и никуда не отправляется. Поддерживаются блоки «user1: + ссылка» и обычные списки по одной ссылке на строку.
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

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.conf,.list,text/plain"
              className="hidden"
              onChange={handleFileChange}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <FileUp className="h-4 w-4" />
              Выбрать .txt файл
            </button>
          </div>

          <span className="text-xs font-medium text-slate-500 tabular-nums">
            Распознано ссылок: {detectedCount}
          </span>
        </div>

        <div className="mt-3">
          <textarea
            value={draftText}
            onChange={(e) => {
              setDraftText(e.target.value);
              if (fileError) setFileError(null);
            }}
            placeholder={'user1:\nvless://...\n\nuser2:\nvless://...'}
            rows={10}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
          />
        </div>

        {fileError && (
          <p className="mt-2 text-xs font-medium text-red-600">{fileError}</p>
        )}

        <div className="mt-5 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            Отмена
          </button>
          <button
            type="button"
            onClick={handleApply}
            disabled={isApplying || detectedCount === 0}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isApplying ? 'Генерация QR...' : `Сгенерировать QR (${detectedCount})`}
          </button>
        </div>
      </div>
    </div>
  );
}
