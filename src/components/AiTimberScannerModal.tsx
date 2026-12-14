import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Loader2,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Trees,
  Upload,
  X,
} from 'lucide-react';
import {
  AI_VERIFICATION_CONFIDENCE_THRESHOLD,
  UNIDENTIFIED_SPECIES_BLOCK_MESSAGE,
  type AiSpeciesScanResult,
} from '../shared/catalog.ts';
import { SafeImage } from './SafeImage.tsx';

export type SpecimenPartType = 'lumber-grain' | 'bark-trunk' | 'leaves-foliage';

interface AiTimberScannerPanelProps {
  authToken: string | null;
  onVerifyAndAutoFill?: (scan: AiSpeciesScanResult) => void;
  actionButtonLabel?: string;
  compact?: boolean;
}

const SPECIMEN_PARTS: Array<{ value: SpecimenPartType; label: string }> = [
  { value: 'lumber-grain', label: 'Raw Lumber Grain' },
  { value: 'bark-trunk', label: 'Bark & Trunk' },
  { value: 'leaves-foliage', label: 'Leaves & Foliage' },
];

async function readAndCompressSpecimenImage(file: File): Promise<{
  imageBase64: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  previewUrl: string;
}> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a PNG, JPG, or WebP photo of lumber, bark, or foliage.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image file.'));
      el.src = objectUrl;
    });

    const maxDim = 1024;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round((img.width || 512) * scale));
    const height = Math.max(1, Math.round((img.height || 512) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable.');
    }
    ctx.drawImage(img, 0, 0, width, height);

    const outMime: 'image/jpeg' = 'image/jpeg';
    const dataUrl = canvas.toDataURL(outMime, 0.86);
    const commaIndex = dataUrl.indexOf(',');
    if (commaIndex < 0) {
      throw new Error('Failed to encode compressed specimen image.');
    }

    return {
      imageBase64: dataUrl.slice(commaIndex + 1),
      mimeType: outMime,
      previewUrl: dataUrl,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function AiTimberScannerPanel({
  authToken,
  onVerifyAndAutoFill,
  actionButtonLabel = 'Verify & Auto-Fill Species Form',
  compact = false,
}: AiTimberScannerPanelProps) {
  const [specimenPart, setSpecimenPart] = useState<SpecimenPartType>('lumber-grain');
  const [notes, setNotes] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [imagePayload, setImagePayload] = useState<{
    imageBase64: string;
    mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
    fileName: string;
  } | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [scanResult, setScanResult] = useState<AiSpeciesScanResult | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg('');
    setScanResult(null);
    try {
      const processed = await readAndCompressSpecimenImage(file);
      setPreviewUrl(processed.previewUrl);
      setImagePayload({
        imageBase64: processed.imageBase64,
        mimeType: processed.mimeType,
        fileName: file.name,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to load specimen image. Please pick a valid JPG, PNG, or WebP photo.'
      );
    }
  };

  const handleAnalyze = async () => {
    if (!imagePayload) {
      setErrorMsg('Upload or capture a clear photo of timber grain, bark, or leaves first.');
      return;
    }

    setAnalyzing(true);
    setErrorMsg('');
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }

      const res = await fetch('/api/ai/identify-species', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          imageBase64: imagePayload.imageBase64,
          mimeType: imagePayload.mimeType,
          specimenPart,
          notes: notes.trim() || undefined,
        }),
      });

      const data = (await res.json()) as {
        scan?: AiSpeciesScanResult;
        error?: string;
      };

      if (!res.ok || !data.scan) {
        setScanResult(null);
        setErrorMsg(
          data.error ?? 'Unable to identify timber specimen right now. Please try again.'
        );
        return;
      }

      setScanResult(data.scan);
    } catch {
      setScanResult(null);
      setErrorMsg('Network error reaching AI Tree Species Identifier. Please retry.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#241714]/14 bg-[#FBF8F1] p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.2em] text-[#4F2117] uppercase">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>AI Tree Species Identifier</span>
            </p>
            <h3 className="mt-1 font-display text-xl font-medium text-[#241714]">
              Scan Lumber Grain, Bark, or Foliage
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#241714]/70">
              Powered by botanical multimodal vision. Verified species ({AI_VERIFICATION_CONFIDENCE_THRESHOLD}%+
              confidence) unlock Shop publishing & live 3D timber recoloring.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-[#4F2117]/25 bg-[#EFE3DC] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#4F2117]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Shop Gate Active</span>
          </span>
        </div>

        {/* Specimen Part Selector */}
        <div className="mt-4">
          <span className="block font-mono text-[10px] font-semibold tracking-wider text-[#241714]/65 uppercase">
            Specimen Type
          </span>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {SPECIMEN_PARTS.map((part) => {
              const active = specimenPart === part.value;
              return (
                <button
                  key={part.value}
                  type="button"
                  onClick={() => setSpecimenPart(part.value)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-[#4F2117] bg-[#4F2117] text-[#F7F3EA]'
                      : 'border-[#241714]/15 bg-[#F7F3EA] text-[#241714] hover:border-[#4F2117]'
                  }`}
                >
                  {part.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Hidden File Inputs */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => void handleFileSelected(e)}
          className="hidden"
          aria-label="Upload timber specimen photo"
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => void handleFileSelected(e)}
          className="hidden"
          aria-label="Capture timber specimen photo with camera"
        />

        {/* Upload Dropzone & Preview */}
        <div
          className={`mt-4 grid gap-3 ${
            previewUrl && !compact ? 'sm:grid-cols-5' : 'grid-cols-1'
          }`}
        >
          <div
            className={`${
              previewUrl && !compact ? 'sm:col-span-3' : ''
            } flex flex-col justify-between rounded-2xl border border-dashed border-[#4F2117]/35 bg-[#F7F3EA]/80 p-4`}
          >
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFE3DC] text-[#4F2117]">
                <ScanSearch className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#241714]">
                  {imagePayload ? imagePayload.fileName : 'Select or capture specimen photograph'}
                </p>
                <p className="mt-0.5 text-[11px] text-[#241714]/65">
                  Use natural daylight showing wood grain pores, bark fissures, or leaf venation.
                </p>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#241714]/20 bg-[#FBF8F1] px-3.5 py-1.5 text-xs font-semibold text-[#241714] transition-colors hover:border-[#4F2117] hover:text-[#4F2117] cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{previewUrl ? 'Replace Photo' : 'Upload Photo'}</span>
              </button>
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#241714]/20 bg-[#FBF8F1] px-3.5 py-1.5 text-xs font-semibold text-[#241714] transition-colors hover:border-[#4F2117] hover:text-[#4F2117] cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Use Camera</span>
              </button>
            </div>
          </div>

          {previewUrl && (
            <div
              className={`${
                !compact ? 'sm:col-span-2' : ''
              } relative overflow-hidden rounded-2xl border border-[#241714]/15 bg-[#EFE7D8]`}
            >
              <SafeImage
                src={previewUrl}
                fallbackLabel="Timber Specimen"
                alt="Timber specimen preview"
                className="h-36 w-full object-cover sm:h-full sm:min-h-[120px]"
              />
              <span className="absolute bottom-2 left-2 rounded-full bg-[#241714]/80 px-2.5 py-0.5 font-mono text-[10px] text-[#F7F3EA]">
                Specimen Preview
              </span>
            </div>
          )}
        </div>

        {/* Optional Origin/Note Hint */}
        <div className="mt-3">
          <label
            htmlFor="ai-specimen-notes"
            className="block font-mono text-[10px] font-semibold tracking-wider text-[#241714]/65 uppercase"
          >
            Harvest Locality or Visual Note <span className="font-normal">(optional)</span>
          </label>
          <input
            id="ai-specimen-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Kiln-dried slab milled in Agusan del Norte, reddish interlocked grain"
            className="mt-1 w-full rounded-xl border border-[#241714]/18 bg-[#F7F3EA] px-3 py-2 text-xs text-[#241714] placeholder:text-[#241714]/45 focus:border-[#4F2117] focus:outline-none"
          />
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-[#9e3b2b]/45 bg-[#f9ece8] px-3.5 py-2.5 text-xs font-medium text-[#241714]"
          >
            {errorMsg}
          </div>
        )}

        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-[11px] text-[#241714]/60">
            Unverified or low-confidence scans cannot publish to the Shop.
          </p>
          <button
            type="button"
            disabled={analyzing || !imagePayload}
            onClick={() => void handleAnalyze()}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full bg-[#4F2117] px-5 py-2 text-xs font-semibold text-[#F7F3EA] shadow-md shadow-[#4F2117]/20 transition-colors hover:bg-[#3B170F] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            {analyzing ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Analyzing Specimen...</span>
              </>
            ) : (
              <>
                <Trees className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Identify Species</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Scan Result Card */}
      {scanResult && (
        <div
          data-testid="ai-species-result"
          className={`rounded-2xl border p-4 sm:p-5 ${
            scanResult.verified
              ? 'border-[#2E5D46]/40 bg-[#EFF5F1]'
              : 'border-[#9e3b2b]/45 bg-[#f9ece8]'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[10px] font-semibold tracking-wider uppercase ${
                    scanResult.verified
                      ? 'bg-[#2E5D46] text-[#F7F3EA]'
                      : 'bg-[#9e3b2b] text-[#F7F3EA]'
                  }`}
                >
                  {scanResult.verified ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>AI Verified Species</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Unidentified / Low Confidence</span>
                    </>
                  )}
                </span>
                <span className="font-mono text-xs font-bold text-[#241714] tabular-nums">
                  {scanResult.confidencePercent}% confidence
                </span>
              </div>

              <h4 className="mt-2.5 font-display text-2xl font-medium text-[#241714]">
                {scanResult.predictedSpecies}
              </h4>
              <p className="text-xs italic text-[#241714]/70">
                {scanResult.scientificName} · {scanResult.suggestedOrigin}
              </p>
            </div>

            {/* Suggested Wood Color Swatch */}
            <div className="flex items-center gap-2 rounded-xl border border-[#241714]/15 bg-[#FBF8F1] px-3 py-2">
              <span
                className="h-8 w-8 rounded-lg border border-[#241714]/20 shadow-inner"
                style={{
                  background: `linear-gradient(135deg, ${scanResult.suggestedToneHex} 0%, ${scanResult.suggestedGrainHex} 100%)`,
                }}
                aria-hidden="true"
              />
              <div className="font-mono text-[10px] leading-tight">
                <span className="block text-[#241714]/55 uppercase">Wood Hex</span>
                <span className="font-semibold text-[#241714]">{scanResult.suggestedToneHex}</span>
              </div>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2.5 border-t border-[#241714]/12 pt-3 text-xs sm:grid-cols-3">
            <div>
              <span className="block font-mono text-[10px] text-[#241714]/55 uppercase">
                Est. Janka Hardness
              </span>
              <span className="font-mono font-semibold text-[#241714] tabular-nums">
                {scanResult.estimatedHardnessLbf.toLocaleString()} lbf
              </span>
            </div>
            <div className="sm:col-span-2">
              <span className="block font-mono text-[10px] text-[#241714]/55 uppercase">
                Hardness & Grain Notes
              </span>
              <p className="text-[#241714]/85">{scanResult.hardnessAndGrainNotes}</p>
            </div>
          </div>

          {scanResult.reasoning && (
            <p className="mt-2.5 text-xs leading-relaxed text-[#241714]/72">
              {scanResult.reasoning}
            </p>
          )}

          {/* Shop Verification Gate Notice or One-Click Auto-Fill */}
          {!scanResult.verified ? (
            <div
              role="alert"
              className="mt-3.5 rounded-xl border border-[#9e3b2b]/45 bg-[#FBF8F1] px-3.5 py-2.5 text-xs font-semibold text-[#7d2a1c]"
            >
              {UNIDENTIFIED_SPECIES_BLOCK_MESSAGE}
            </div>
          ) : (
            onVerifyAndAutoFill && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#241714]/12 pt-3">
                <p className="text-[11px] font-medium text-[#2E5D46]">
                  Cryptographically verified by AI and eligible for unlimited Shop species listing.
                </p>
                <button
                  type="button"
                  onClick={() => onVerifyAndAutoFill(scanResult)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#241714] px-4 py-2 text-xs font-semibold text-[#F7F3EA] transition-colors hover:bg-[#4F2117] cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{actionButtonLabel}</span>
                </button>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}

interface AiTimberScannerModalProps {
  open: boolean;
  authToken: string | null;
  isSeller: boolean;
  onClose: () => void;
  onVerifyAndRegisterInSeller: (scan: AiSpeciesScanResult) => void;
}

export function AiTimberScannerModal({
  open,
  authToken,
  isSeller,
  onClose,
  onVerifyAndRegisterInSeller,
}: AiTimberScannerModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#241714]/72 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="AI Tree Species Identifier"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-[#241714]/15 bg-[#F7F3EA] shadow-2xl sm:max-h-[92vh] sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-[#241714]/10 px-5 py-4 sm:px-6">
          <div>
            <p className="font-mono text-[10px] font-semibold tracking-[0.2em] text-[#4F2117] uppercase">
              Botanical Verification Lab
            </p>
            <h2 className="mt-0.5 font-display text-2xl font-semibold text-[#241714]">
              Identify & Verify Tree Species
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI timber scanner"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[#241714] hover:bg-[#E4D9C6] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
          <AiTimberScannerPanel
            authToken={authToken}
            actionButtonLabel={
              isSeller
                ? 'Verify & Auto-Fill Species Form'
                : 'Sign In as Seller to Publish Species'
            }
            onVerifyAndAutoFill={(scan) => {
              onClose();
              onVerifyAndRegisterInSeller(scan);
            }}
          />
        </div>
      </div>
    </div>
  );
}
