import { ImagePlus, Loader2, Search, Volume2, X } from 'lucide-react';
import { type ChangeEvent, type FormEvent, useRef, useState } from 'react';
import { runSemanticSearch } from '../../lib/api';
import type { Fragrance, SemanticMatchItem } from '../../types/fragrance';
import { FragranceCard } from '../FragranceCard';

interface SemanticMatchPanelProps {
  onSelectFragrance: (fragrance: Fragrance) => void;
  isWishlisted: (id: string) => boolean;
  isOnShelf: (id: string) => boolean;
  isCompared: (id: string) => boolean;
  onToggleWishlist: (fragrance: Fragrance) => void;
  onToggleShelf: (fragrance: Fragrance) => void;
  onToggleCompare: (fragrance: Fragrance) => void;
  onClose: () => void;
}

const EXAMPLE_PROMPTS = [
  'Rain-soaked cedar library after dark',
  'Crisp Mediterranean salt and sun-warmed fig leaf',
  'Dry smoked iris with cold mineral stone',
  'Spiced black tea and roasted cardamom',
];

export function SemanticMatchPanel({
  onSelectFragrance,
  isWishlisted,
  isOnShelf,
  isCompared,
  onToggleWishlist,
  onToggleShelf,
  onToggleCompare,
  onClose,
}: SemanticMatchPanelProps) {
  const [query, setQuery] = useState('');
  const [mediaFileName, setMediaFileName] = useState<string | null>(null);
  const [mediaMimeType, setMediaMimeType] = useState<string | null>(null);
  const [mediaData, setMediaData] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [matches, setMatches] = useState<SemanticMatchItem[]>([]);
  const [searchedOnce, setSearchedOnce] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setStatusMessage('Please select an image or audio file under 4 MB.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setMediaFileName(file.name);
      setMediaMimeType(file.type || 'image/png');
      setMediaData(base64);
      setStatusMessage(null);
    };
    reader.onerror = () => {
      setStatusMessage('Unable to read this file. Check browser file permissions or try another image/audio clip.');
    };
    reader.readAsDataURL(file);
  };

  const clearMedia = () => {
    setMediaFileName(null);
    setMediaMimeType(null);
    setMediaData(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const executeMatch = async (customQuery?: string) => {
    const targetQuery = customQuery !== undefined ? customQuery : query;
    if (!targetQuery.trim() && !mediaData) {
      setStatusMessage('Describe a mood, environment, or attach an image/audio reference.');
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setStatusMessage(null);
    setSearchedOnce(true);

    try {
      const res = await runSemanticSearch(
        {
          query: targetQuery.trim() || undefined,
          mediaData: mediaData || undefined,
          mediaMimeType: mediaMimeType || undefined,
          limit: 8,
        },
        controller.signal
      );
      if (controller.signal.aborted) return;

      if (res.status !== 'ok') {
        setMatches([]);
        setStatusMessage(res.message || 'Semantic search is unavailable right now.');
      } else {
        setMatches(res.matches);
        if (res.matches.length === 0) {
          setStatusMessage('No matching semantic vectors returned.');
        }
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setMatches([]);
        setStatusMessage(err instanceof Error ? err.message : 'Semantic search failed.');
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void executeMatch();
  };

  return (
    <section
      aria-label="Semantic and Multimodal Fragrance Match"
      className="lg-panel mb-8 bg-white p-5 text-black sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b-4 border-black pb-4">
        <div>
          <p className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.2em] text-[#475569]">
            Vector Similarity · Gemini Embedding 2
          </p>
          <h2 className="mt-1 font-display text-3xl uppercase text-black">
            Semantic &amp; Multimodal Match
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close semantic match panel"
          className="lg-btn inline-flex h-9 w-9 items-center justify-center"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="flex-1">
            <label htmlFor="semantic-query-input" className="sr-only">
              Describe a scent mood, scene, or texture
            </label>
            <input
              id="semantic-query-input"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Describe a mood, place, fabric, or texture (e.g., rain-soaked cedar library)..."
              className="lg-input w-full px-4 py-3 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,audio/*"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Attach moodboard image or audio"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="lg-btn inline-flex min-h-[46px] items-center gap-2 px-4 py-2 text-xs"
            >
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
              <span>Attach Image / Audio</span>
            </button>

            <button
              type="submit"
              disabled={loading}
              className="lg-btn-primary inline-flex min-h-[46px] items-center gap-2 px-5 py-2 text-xs disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Search className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{loading ? 'Matching...' : 'Find Matches'}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.14em] text-[#475569]">
            Examples:
          </span>
          {EXAMPLE_PROMPTS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => {
                setQuery(preset);
                void executeMatch(preset);
              }}
              className="rounded-[4px] border-2 border-black bg-[#F4F4F5] px-2.5 py-1 font-mono-tabular text-[10px] font-bold text-black transition-colors hover:bg-[#CCFF00]"
            >
              {preset}
            </button>
          ))}
        </div>

        {mediaFileName && (
          <div className="inline-flex items-center gap-2 rounded-[4px] border-2 border-black bg-[#CCFF00] px-3 py-1.5 font-mono-tabular text-xs font-bold text-black">
            {mediaMimeType?.startsWith('audio/') ? (
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Attached: {mediaFileName}</span>
            <button
              type="button"
              onClick={clearMedia}
              aria-label="Remove attached file"
              className="ml-1 border-l-2 border-black pl-1.5 hover:text-red-700"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </form>

      {statusMessage && (
        <div
          role="status"
          className="mt-4 rounded-[4px] border-2 border-black bg-[#CCFF00] px-4 py-3 font-mono-tabular text-xs font-bold text-black"
        >
          {statusMessage}
        </div>
      )}

      {matches.length > 0 && (
        <div className="mt-6">
          <div className="mb-4 flex items-center justify-between border-t-4 border-black pt-4">
            <p className="font-mono-tabular text-xs font-bold uppercase tracking-[0.14em] text-black">
              Top {matches.length} Vector Matches
            </p>
            <span className="font-mono-tabular text-[11px] font-bold text-[#475569]">
              Ranked by cosine similarity
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 sm:gap-4">
            {matches.map((item) => (
              <div key={item.fragrance.id} className="flex flex-col gap-2">
                <div className="flex items-center justify-between rounded-[4px] border-2 border-black bg-[#CCFF00] px-2.5 py-1 font-mono-tabular text-[11px] font-bold uppercase text-black">
                  <span>Similarity</span>
                  <span>{item.matchPercent}%</span>
                </div>
                <FragranceCard
                  fragrance={item.fragrance}
                  onSelect={onSelectFragrance}
                  isWishlisted={isWishlisted(item.fragrance.id)}
                  isOnShelf={isOnShelf(item.fragrance.id)}
                  isCompared={isCompared(item.fragrance.id)}
                  onToggleWishlist={onToggleWishlist}
                  onToggleShelf={onToggleShelf}
                  onToggleCompare={onToggleCompare}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {!loading && searchedOnce && matches.length === 0 && !statusMessage && (
        <p className="mt-4 font-mono-tabular text-xs text-[#475569]">
          No vector matches returned for that prompt.
        </p>
      )}
    </section>
  );
}
