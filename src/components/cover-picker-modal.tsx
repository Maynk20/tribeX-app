import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Camera, Image as ImageIcon, Link as LinkIcon, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { getCuratedCovers } from "@/lib/curated-covers";

interface CoverPickerModalProps {
  open: boolean;
  onClose: () => void;
  category: string;
  onSelectFile: (file: File) => void;
  onSelectUrl: (url: string) => void;
}

/** Modal picker offering file upload, camera capture, curated category covers, and custom URL input. */
export function CoverPickerModal({
  open,
  onClose,
  category,
  onSelectFile,
  onSelectUrl,
}: CoverPickerModalProps) {
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [urlInput, setUrlInput] = useState("");

  if (!open || typeof document === "undefined") return null;

  const curated = getCuratedCovers(category);

  function handleFilePicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file (JPG, PNG or WebP)");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image exceeds 5MB limit");
      return;
    }
    onSelectFile(file);
    onClose();
  }

  function handleApplyUrl(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!/^https?:\/\/\S+$/i.test(trimmed)) {
      toast.error("Enter a valid image URL starting with https:// or http://");
      return;
    }
    onSelectUrl(trimmed);
    setUrlInput("");
    onClose();
  }

  return createPortal(
    <>
      <div className="fixed inset-0 z-[99998] bg-black/80 backdrop-blur-sm" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Choose Cover Photo"
        onClick={(e) => e.stopPropagation()}
        className="fixed bottom-0 left-1/2 z-[99999] max-h-[90vh] w-full max-w-lg -translate-x-1/2 overflow-y-auto rounded-t-3xl border border-border bg-card p-5 shadow-2xl sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:rounded-3xl"
      >
        <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-border sm:hidden" />

        <div className="flex items-center justify-between pb-3">
          <div>
            <h3 className="text-lg font-extrabold tracking-tight">Choose Cover Photo</h3>
            <p className="text-xs text-muted-foreground">
              Pick a curated template for {category || "your plan"} or upload your own.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cover picker"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-border/60 text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <input
          ref={galleryRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/*"
          className="hidden"
          onChange={handleFilePicked}
        />
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleFilePicked}
        />

        {/* Upload & Camera action cards matching Flutter StorageService */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => galleryRef.current?.click()}
            className="flex flex-col items-start gap-2 rounded-2xl border border-border bg-background p-3.5 text-left transition hover:border-primary/60 active:scale-[0.98]"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <Upload className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-bold text-foreground">Upload Photo</p>
              <p className="text-[11px] text-muted-foreground">Choose from device</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => cameraRef.current?.click()}
            className="flex flex-col items-start gap-2 rounded-2xl border border-border bg-background p-3.5 text-left transition hover:border-primary/60 active:scale-[0.98]"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <Camera className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-bold text-foreground">Take Photo</p>
              <p className="text-[11px] text-muted-foreground">Use device camera</p>
            </div>
          </button>
        </div>

        {/* Curated Templates */}
        <div className="mt-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Curated Templates{category ? ` · ${category}` : ""}
          </p>
          <div className="mt-2.5 flex gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {curated.map((url) => (
              <button
                key={url}
                type="button"
                onClick={() => {
                  onSelectUrl(url);
                  onClose();
                }}
                className="group relative h-24 w-40 shrink-0 overflow-hidden rounded-2xl border border-border bg-muted transition hover:border-primary active:scale-95"
              >
                <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />
                <span className="absolute bottom-1.5 right-1.5 flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[9px] font-bold text-white">
                  <ImageIcon className="h-2.5 w-2.5" /> Use Cover
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Custom Image URL */}
        <form onSubmit={handleApplyUrl} className="mt-5">
          <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Or paste image URL
          </label>
          <div className="mt-2 flex items-center gap-2">
            <div className="flex flex-1 items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 focus-within:border-primary">
              <LinkIcon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://images.unsplash.com/…"
                className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition hover:opacity-90 active:scale-95"
            >
              Apply
            </button>
          </div>
        </form>
      </div>
    </>,
    document.body,
  );
}
