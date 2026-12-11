import {
  ArrowRight,
  Bookmark,
  Check,
  ChevronDown,
  Copy,
  Plus,
  Search,
  Send,
  SlidersHorizontal,
  Square,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { askFragChatStream, type AskAdvisorPayload } from '../lib/api';
import type {
  AskHistoryTurn,
  Fragrance,
  ShelfEntry,
  WishlistEntry,
} from '../types/fragrance';
import { FragranceImageFrame } from './FragranceImageFrame';
import { CompareBottlesIcon, FragAskDropIcon } from './icons/FragranceIcons';

interface AskViewProps {
  shelf: ShelfEntry[];
  wishlist: WishlistEntry[];
  compare: Fragrance[];
  isOnline?: boolean;
  initialPrompt?: string | null;
  onConsumeInitialPrompt?: () => void;
  onSearchCatalog: (query: string) => void;
  onSelectFragrance: (fragrance: Fragrance) => void;
  isWishlisted: (id: string) => boolean;
  isOnShelf: (id: string) => boolean;
  isCompared: (id: string) => boolean;
  onToggleWishlist: (fragrance: Fragrance) => void;
  onToggleShelf: (fragrance: Fragrance) => void;
  onToggleCompare: (fragrance: Fragrance) => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'advisor';
  text: string;
  streaming?: boolean;
  error?: string | null;
  priceNotice?: string | null;
  matchedCatalogItems?: Fragrance[];
  recommendedNotes?: string[];
  followUps?: string[];
  retryPrompt?: string;
}

const CHAT_STORAGE_KEY = 'fragask_chat_history_v1';
const DRAFT_STORAGE_KEY = 'fragask_prompt_draft';

const ARCHIVE_STARTER_PROMPTS = [
  'Suggest 3 dry woody fragrances for warm humid weather',
  'Compare Bleu de Chanel EDP vs Dior Sauvage EDP for daily office wear',
  'Why do iris and orris butter smell powdery and creamy?',
  'Recommend fresh citrus & vetiver scents without vanilla',
];

const WEATHER_CONTEXTS = ['Any weather', 'Hot & humid', 'Mild spring', 'Crisp autumn', 'Cold winter'];
const OCCASION_CONTEXTS = ['Any occasion', 'Daily & Office', 'Evening & Date', 'Casual & Weekend', 'Signature'];
const GENDER_CONTEXTS = [
  { id: 'all', label: 'All' },
  { id: 'unisex', label: 'Unisex' },
  { id: 'women', label: 'Women' },
  { id: 'men', label: 'Men' },
];
const LIMIT_OPTIONS: Array<{ value: number | null; label: string }> = [
  { value: null, label: 'Auto' },
  { value: 2, label: '2' },
  { value: 3, label: '3' },
  { value: 5, label: '5' },
  { value: 8, label: '8' },
];
const EXCLUDE_NOTE_OPTIONS = ['Oud', 'Vanilla', 'Rose', 'Leather', 'Patchouli'];

function renderInlineFormatting(line: string): ReactNode[] {
  // Split **bold** segments safely without any raw HTML injection
  const tokens = line.split(/(\*\*[^*]+\*\*)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-black">
          {token.slice(2, -2)}
        </strong>
      );
    }
    return <Fragment key={idx}>{token}</Fragment>;
  });
}

function FormattedChatText({ text, streaming }: { text: string; streaming?: boolean }) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let listItems: string[] = [];
  let listOrdered = false;

  const flushList = (keySuffix: number) => {
    if (listItems.length === 0) return;
    if (listOrdered) {
      blocks.push(
        <ol key={`ol-${keySuffix}`} className="my-2 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-[#18181B]">
          {listItems.map((item, i) => (
            <li key={i}>{renderInlineFormatting(item)}</li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul key={`ul-${keySuffix}`} className="my-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-[#18181B]">
          {listItems.map((item, i) => (
            <li key={i}>{renderInlineFormatting(item)}</li>
          ))}
        </ul>
      );
    }
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
    const orderedMatch = trimmed.match(/^\d+[.)]\s+(.+)$/);

    if (bulletMatch) {
      if (listItems.length > 0 && listOrdered) flushList(idx);
      listOrdered = false;
      listItems.push(bulletMatch[1]);
      return;
    }

    if (orderedMatch) {
      if (listItems.length > 0 && !listOrdered) flushList(idx);
      listOrdered = true;
      listItems.push(orderedMatch[1]);
      return;
    }

    flushList(idx);

    if (!trimmed) return;

    if (trimmed.startsWith('### ') || trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
      const headingText = trimmed.replace(/^#{1,3}\s+/, '');
      blocks.push(
        <h3
          key={`h-${idx}`}
          className="mt-3 mb-1 font-mono-tabular text-xs font-semibold uppercase tracking-[0.1em] text-black first:mt-0"
        >
          {renderInlineFormatting(headingText)}
        </h3>
      );
      return;
    }

    blocks.push(
      <p key={`p-${idx}`} className="my-2 text-sm leading-relaxed text-[#18181B] first:mt-0 last:mb-0">
        {renderInlineFormatting(trimmed)}
      </p>
    );
  });

  flushList(lines.length);

  if (blocks.length === 0 && streaming) {
    return (
      <div className="flex items-center gap-2 py-1 font-mono-tabular text-xs text-[#475569]">
        <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-black" />
        <span>Thinking…</span>
      </div>
    );
  }

  return (
    <div className="min-w-0">
      {blocks}
      {streaming && (
        <span
          aria-hidden="true"
          className="ml-1 inline-block h-3.5 w-1.5 animate-pulse bg-black align-middle"
        />
      )}
    </div>
  );
}

export function AskView({
  shelf,
  wishlist,
  compare,
  isOnline = true,
  initialPrompt = null,
  onConsumeInitialPrompt,
  onSearchCatalog,
  onSelectFragrance,
  isWishlisted,
  isOnShelf,
  isCompared,
  onToggleWishlist,
  onToggleShelf,
  onToggleCompare,
}: AskViewProps) {
  const [question, setQuestion] = useState<string>(() => {
    try {
      return window.sessionStorage.getItem(DRAFT_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });

  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const raw = window.sessionStorage.getItem(CHAT_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(
          (m) =>
            m &&
            (m.role === 'user' || m.role === 'advisor') &&
            typeof m.id === 'string' &&
            typeof m.text === 'string'
        )
        .map((m) => ({ ...m, streaming: false }))
        .slice(-30);
    } catch {
      return [];
    }
  });

  const [limitOverride, setLimitOverride] = useState<number | null>(null);
  const [weatherContext, setWeatherContext] = useState('Any weather');
  const [occasionContext, setOccasionContext] = useState('Any occasion');
  const [genderContext, setGenderContext] = useState('all');
  const [excludedNotes, setExcludedNotes] = useState<string[]>([]);
  const [includePersonalContext, setIncludePersonalContext] = useState(true);
  const [constraintsOpen, setConstraintsOpen] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const threadEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const lastAutoPromptRef = useRef<string | null>(null);

  useEffect(() => {
    try {
      if (question) {
        window.sessionStorage.setItem(DRAFT_STORAGE_KEY, question);
      } else {
        window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [question]);

  useEffect(() => {
    try {
      const toSave = messages.filter((m) => !m.streaming).slice(-30);
      if (toSave.length > 0) {
        window.sessionStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(toSave));
      } else {
        window.sessionStorage.removeItem(CHAT_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [messages]);

  useEffect(() => {
    if (messages.length > 0) {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages.length, streaming]);

  // Auto-resize composer textarea cleanly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(160, Math.max(44, el.scrollHeight))}px`;
  }, [question]);

  const starterPrompts = useMemo(() => {
    const prompts: string[] = [];
    if (shelf.length > 0) {
      prompts.push('What should I wear today from my shelf?');
      if (shelf.length >= 2) {
        prompts.push('Suggest layering combos using bottles on my shelf');
      }
    }
    if (wishlist.length > 0) {
      prompts.push('Which bottle from my Next Buy list complements my shelf best?');
    }
    for (const base of ARCHIVE_STARTER_PROMPTS) {
      if (prompts.length >= 4) break;
      prompts.push(base);
    }
    return prompts.slice(0, 4);
  }, [shelf.length, wishlist.length]);

  const toggleExcluded = (note: string) => {
    setExcludedNotes((prev) =>
      prev.includes(note) ? prev.filter((n) => n !== note) : [...prev, note]
    );
  };

  const activeConstraintCount =
    (limitOverride !== null ? 1 : 0) +
    (genderContext !== 'all' ? 1 : 0) +
    (weatherContext !== 'Any weather' ? 1 : 0) +
    (occasionContext !== 'Any occasion' ? 1 : 0) +
    excludedNotes.length;

  const stopGeneration = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setStreaming(false);
    setMessages((prev) =>
      prev.map((m) =>
        m.streaming
          ? {
              ...m,
              streaming: false,
              text: m.text || 'Response stopped.',
            }
          : m
      )
    );
  };

  const handleNewChat = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setStreaming(false);
    setMessages([]);
    try {
      window.sessionStorage.removeItem(CHAT_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || streaming) return;

    const userMsgId = `u-${Date.now()}`;
    const assistantMsgId = `a-${Date.now() + 1}`;

    if (!isOnline) {
      setMessages((prev) => [
        ...prev,
        { id: userMsgId, role: 'user', text: trimmed },
        {
          id: assistantMsgId,
          role: 'advisor',
          text: '',
          error: 'You are currently offline. Reconnect to chat with FragAsk.',
          retryPrompt: trimmed,
        },
      ]);
      setQuestion('');
      return;
    }

    const historyTurns: AskHistoryTurn[] = messages
      .filter((m) => !m.error && m.text.trim().length > 0)
      .slice(-10)
      .map((m) => ({
        role: m.role,
        text: m.text,
      }));

    setQuestion('');
    setStreaming(true);
    setConstraintsOpen(false);

    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: 'user', text: trimmed },
      { id: assistantMsgId, role: 'advisor', text: '', streaming: true },
    ]);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const payload: AskAdvisorPayload = {
      question: trimmed,
      limit: limitOverride,
      occasion: occasionContext,
      weather: weatherContext,
      gender: genderContext,
      excludedNotes,
      history: historyTurns,
      shelfNames: includePersonalContext
        ? shelf.map((s) => `${s.fragrance.name} (${s.fragrance.brandName})`)
        : [],
      wishlistNames: includePersonalContext
        ? wishlist.map((w) => `${w.fragrance.name} (${w.fragrance.brandName})`)
        : [],
      compareNames: includePersonalContext
        ? compare.map((c) => `${c.name} (${c.brandName})`)
        : [],
      shelfItems: includePersonalContext
        ? shelf.map((s) => ({
            id: s.fragrance.id,
            name: s.fragrance.name,
            brandName: s.fragrance.brandName,
            format: s.format,
            shelfName: s.shelfName,
            mainAccords: s.fragrance.mainAccords.slice(0, 5),
            allNotes: s.fragrance.allNotes.slice(0, 10),
            personalRating: s.personalRating,
            wearCount: s.wearCount,
            wearNotes: s.wearNotes || s.occasion || null,
          }))
        : [],
      nextBuyItems: includePersonalContext
        ? wishlist.map((w) => ({
            id: w.fragrance.id,
            name: w.fragrance.name,
            brandName: w.fragrance.brandName,
            priority: w.priority || 'Must Buy Next',
            targetFormat: w.targetFormat || 'Full Bottle',
            note: w.note || null,
            mainAccords: w.fragrance.mainAccords.slice(0, 5),
            allNotes: w.fragrance.allNotes.slice(0, 10),
          }))
        : [],
    };

    let accumulated = '';
    let receivedPriceNotice: string | null = null;

    try {
      await askFragChatStream(payload, {
        signal: controller.signal,
        onMeta: (meta) => {
          receivedPriceNotice = meta.priceNotice || null;
        },
        onChunk: (delta) => {
          accumulated += delta;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId
                ? { ...m, text: accumulated, priceNotice: receivedPriceNotice }
                : m
            )
          );
        },
        onDone: (done) => {
          const finalText = (done.replyText || accumulated).trim();
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId
                ? {
                    ...m,
                    text: finalText || 'I am ready for your next question.',
                    streaming: false,
                    priceNotice: receivedPriceNotice,
                    matchedCatalogItems: done.matchedCatalogItems,
                    recommendedNotes: done.recommendedNotes,
                    followUps: done.followUps,
                  }
                : m
            )
          );
        },
      });
    } catch (err) {
      if (controller.signal.aborted) return;
      const errMsg = err instanceof Error ? err.message : 'Unable to reach FragAsk right now.';
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,
                streaming: false,
                error: errMsg,
                retryPrompt: trimmed,
              }
            : m
        )
      );
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setStreaming(false);
    }
  };

  useEffect(() => {
    if (!initialPrompt || streaming || lastAutoPromptRef.current === initialPrompt) return;
    lastAutoPromptRef.current = initialPrompt;
    setIncludePersonalContext(true);
    onConsumeInitialPrompt?.();
    void sendMessage(initialPrompt);
  }, [initialPrompt, streaming, onConsumeInitialPrompt]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(question);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (question.trim() && !streaming) {
        void sendMessage(question);
      }
    }
  };

  const handleCopyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((curr) => (curr === id ? null : curr));
      }, 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <section
      aria-labelledby="fragask-heading"
      className="flex min-h-[calc(100dvh-56px)] flex-col bg-[#121212] text-white sm:min-h-[calc(100dvh-72px)]"
    >
      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-3.5 pt-4 sm:px-6 sm:pt-7 lg:px-8">
        {/* Compact Chat Header */}
        <header className="flex items-center justify-between gap-3 border-b-2 border-[#27272A] pb-3 sm:pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] border-2 border-black bg-[#CCFF00] text-black shadow-[2px_2px_0_0_#000] sm:h-10 sm:w-10">
              <FragAskDropIcon className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1
                id="fragask-heading"
                className="font-display text-2xl leading-none text-white [text-shadow:3px_3px_0_#000] sm:text-4xl"
              >
                FragAsk
              </h1>
              <p className="mt-0.5 text-[11px] font-normal text-[#A1A1AA] sm:text-xs">
                Interactive Gemini scent chat — ask follow-ups, compare bottles, or analyze your shelf.
              </p>
            </div>
          </div>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleNewChat}
              className="lg-btn inline-flex min-h-[34px] shrink-0 items-center gap-1.5 px-3 text-[11px] sm:min-h-[38px] sm:px-3.5 sm:text-xs"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>New Chat</span>
            </button>
          )}
        </header>

        {/* Conversation Timeline */}
        <div className="flex-1 py-4 sm:py-6">
          {messages.length === 0 ? (
            <div className="flex flex-col justify-center py-4 sm:py-10">
              <div className="rounded-[8px] border-2 border-black bg-white p-5 text-black shadow-[4px_4px_0_0_#000] sm:border-4 sm:p-7 sm:shadow-[6px_6px_0_0_#000]">
                <p className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569]">
                  Conversational Fragrance Specialist
                </p>
                <h2 className="mt-1.5 font-display text-2xl uppercase leading-tight text-black sm:text-3xl">
                  Ask anything about scent, notes, or your wardrobe
                </h2>
                <p className="mt-2 max-w-[64ch] text-sm font-normal leading-relaxed text-[#334155]">
                  Start a back-and-forth conversation. Ask about note pyramids, layering combos from your
                  shelf, comparisons between releases, or weather-ready picks—your full chat stays right
                  here as you follow up.
                </p>

                <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {starterPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="group flex min-h-[46px] items-center justify-between gap-3 rounded-[6px] border-2 border-black bg-[#F4F4F5] px-3.5 py-2.5 text-left text-xs font-medium text-black transition-colors hover:bg-[#CCFF00]"
                    >
                      <span>{prompt}</span>
                      <ArrowRight
                        className="h-3.5 w-3.5 shrink-0 text-black transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4 sm:space-y-5" role="log" aria-live="polite">
              {messages.map((msg, idx) => {
                const isLastMessage = idx === messages.length - 1;

                if (msg.role === 'user') {
                  return (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.14 }}
                      className="flex justify-end"
                    >
                      <div className="max-w-[88%] rounded-[10px] rounded-br-[2px] border-2 border-black bg-[#CCFF00] px-4 py-2.5 text-sm font-medium leading-relaxed text-black shadow-[3px_3px_0_0_#000] sm:max-w-[76%]">
                        <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                      </div>
                    </motion.div>
                  );
                }

                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.16 }}
                    className="flex justify-start"
                  >
                    <article className="w-full max-w-full rounded-[10px] rounded-bl-[2px] border-2 border-black bg-white p-4 text-black shadow-[4px_4px_0_0_#000] sm:max-w-[92%] sm:p-5">
                      <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-black/15 pb-2">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1 rounded-[4px] border border-black bg-[#CCFF00] px-2 py-0.5 font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.08em] text-black">
                            <FragAskDropIcon className="h-3 w-3" aria-hidden="true" />
                            <span>FragAsk</span>
                          </span>
                          {msg.streaming && (
                            <span className="font-mono-tabular text-[10px] text-[#475569]">
                              Replying…
                            </span>
                          )}
                        </div>

                        {!msg.streaming && msg.text && !msg.error && (
                          <button
                            type="button"
                            onClick={() => void handleCopyText(msg.id, msg.text)}
                            aria-label="Copy reply"
                            className="inline-flex items-center gap-1 rounded-[4px] px-2 py-0.5 font-mono-tabular text-[10px] font-medium text-[#475569] transition-colors hover:bg-[#F4F4F5] hover:text-black"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="h-3 w-3 text-black" aria-hidden="true" />
                                <span className="text-black">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" aria-hidden="true" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      {msg.error ? (
                        <div className="space-y-2.5">
                          <p className="rounded-[6px] border border-black/30 bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#991B1B]">
                            {msg.error}
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            {msg.retryPrompt && (
                              <button
                                type="button"
                                onClick={() => void sendMessage(msg.retryPrompt!)}
                                className="lg-btn-primary px-3 py-1.5 text-xs"
                              >
                                Retry Message
                              </button>
                            )}
                            {msg.retryPrompt && (
                              <button
                                type="button"
                                onClick={() => onSearchCatalog(msg.retryPrompt!)}
                                className="lg-btn px-3 py-1.5 text-xs"
                              >
                                Search Catalog Directly
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <>
                          {msg.priceNotice && (
                            <p className="mb-2.5 rounded-[4px] border border-black/20 bg-[#F4F4F5] px-2.5 py-1.5 font-mono-tabular text-[11px] text-[#334155]">
                              {msg.priceNotice}
                            </p>
                          )}

                          <FormattedChatText text={msg.text} streaming={msg.streaming} />

                          {!msg.streaming &&
                            msg.recommendedNotes &&
                            msg.recommendedNotes.length > 0 && (
                              <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-black/15 pt-3">
                                <span className="font-mono-tabular text-[10px] font-medium uppercase tracking-[0.08em] text-[#475569]">
                                  Notes:
                                </span>
                                {msg.recommendedNotes.map((note) => (
                                  <button
                                    key={note}
                                    type="button"
                                    onClick={() => onSearchCatalog(note)}
                                    className="inline-flex items-center gap-1 rounded-[4px] border border-black bg-[#F4F4F5] px-2 py-0.5 font-mono-tabular text-[10px] font-medium capitalize text-black transition-colors hover:bg-[#CCFF00]"
                                  >
                                    <Search className="h-2.5 w-2.5" aria-hidden="true" />
                                    <span>{note}</span>
                                  </button>
                                ))}
                              </div>
                            )}

                          {!msg.streaming &&
                            msg.matchedCatalogItems &&
                            msg.matchedCatalogItems.length > 0 && (
                              <div className="mt-4 border-t border-black/15 pt-3.5">
                                <p className="mb-2.5 font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.12em] text-[#475569]">
                                  Referenced Bottles ({msg.matchedCatalogItems.length})
                                </p>
                                <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                                  {msg.matchedCatalogItems.map((item) => {
                                    const owned = isOnShelf(item.id);
                                    const queued = isWishlisted(item.id);
                                    const compared = isCompared(item.id);
                                    return (
                                      <div
                                        key={item.id}
                                        className="flex min-w-0 flex-col justify-between rounded-[6px] border-2 border-black bg-[#F4F4F5] p-2 sm:p-2.5"
                                      >
                                        <button
                                          type="button"
                                          onClick={() => onSelectFragrance(item)}
                                          className="group flex flex-col gap-2 text-left sm:flex-row sm:items-start sm:gap-2.5"
                                        >
                                          <div className="w-full sm:w-14 sm:shrink-0">
                                            <FragranceImageFrame
                                              name={item.name}
                                              brandName={item.brandName}
                                              image={item.image}
                                              size="thumb"
                                            />
                                          </div>
                                          <div className="min-w-0 flex-1">
                                            <p className="truncate font-mono-tabular text-[9px] uppercase tracking-[0.06em] text-[#475569] sm:text-[10px]">
                                              {item.brandName}
                                            </p>
                                            <p className="line-clamp-2 font-display text-sm uppercase leading-tight text-black group-hover:underline sm:text-base">
                                              {item.name}
                                            </p>
                                            <p className="mt-0.5 font-mono-tabular text-[9px] text-[#475569] sm:text-[10px]">
                                              {[
                                                item.releaseYear,
                                                item.ratingValue !== null
                                                  ? `${item.ratingValue.toFixed(1)} ★`
                                                  : null,
                                              ]
                                                .filter(Boolean)
                                                .join(' · ')}
                                            </p>
                                          </div>
                                        </button>

                                        <div className="mt-2 grid grid-cols-3 gap-1 border-t border-black/15 pt-1.5">
                                          <button
                                            type="button"
                                            onClick={() => onToggleShelf(item)}
                                            className={`inline-flex min-h-[26px] items-center justify-center gap-0.5 rounded-[4px] border border-black px-0.5 font-mono-tabular text-[8px] font-semibold uppercase sm:min-h-[28px] sm:gap-1 sm:px-1 sm:text-[9px] ${
                                              owned
                                                ? 'bg-[#CCFF00] text-black'
                                                : 'bg-white text-black hover:bg-[#CCFF00]'
                                            }`}
                                          >
                                            <Check className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                                            <span className="truncate">{owned ? 'Owned' : 'Shelf'}</span>
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => onToggleWishlist(item)}
                                            className={`inline-flex min-h-[26px] items-center justify-center gap-0.5 rounded-[4px] border border-black px-0.5 font-mono-tabular text-[8px] font-semibold uppercase sm:min-h-[28px] sm:gap-1 sm:px-1 sm:text-[9px] ${
                                              queued
                                                ? 'bg-[#CCFF00] text-black'
                                                : 'bg-white text-black hover:bg-[#CCFF00]'
                                            }`}
                                          >
                                            <Bookmark className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                                            <span className="truncate">{queued ? 'Queued' : 'Buy'}</span>
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => onToggleCompare(item)}
                                            aria-label={compared ? 'Remove from comparison' : 'Compare fragrance'}
                                            className={`inline-flex min-h-[26px] items-center justify-center gap-0.5 rounded-[4px] border border-black px-0.5 font-mono-tabular text-[8px] font-semibold uppercase sm:min-h-[28px] sm:gap-1 sm:px-1 sm:text-[9px] ${
                                              compared
                                                ? 'bg-black text-[#CCFF00]'
                                                : 'bg-white text-black hover:bg-[#CCFF00]'
                                            }`}
                                          >
                                            <CompareBottlesIcon className="h-2.5 w-2.5 shrink-0" />
                                            <span className="hidden truncate sm:inline">{compared ? 'Paired' : 'Compare'}</span>
                                            <span className="truncate sm:hidden">{compared ? 'Pair' : 'Cmp'}</span>
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                          {!msg.streaming &&
                            isLastMessage &&
                            msg.followUps &&
                            msg.followUps.length > 0 && (
                              <div className="mt-3.5 flex flex-wrap gap-1.5 border-t border-black/15 pt-3">
                                {msg.followUps.map((followUp) => (
                                  <button
                                    key={followUp}
                                    type="button"
                                    disabled={streaming}
                                    onClick={() => void sendMessage(followUp)}
                                    className="inline-flex items-center gap-1 rounded-[6px] border border-black bg-[#F4F4F5] px-2.5 py-1 text-left text-[11px] font-medium text-black transition-colors hover:bg-[#CCFF00] disabled:opacity-50"
                                  >
                                    <span>{followUp}</span>
                                    <ArrowRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  </button>
                                ))}
                              </div>
                            )}
                        </>
                      )}
                    </article>
                  </motion.div>
                );
              })}
            </div>
          )}
          <div ref={threadEndRef} className="h-4" />
        </div>

        {/* Sticky Bottom Chat Composer (Gemini-style) */}
        <div className="sticky bottom-[calc(56px+env(safe-area-inset-bottom))] z-20 -mx-3.5 bg-gradient-to-t from-[#121212] via-[#121212]/95 to-transparent px-3.5 pb-3 pt-4 sm:-mx-6 sm:px-6 sm:pb-5 lg:bottom-0 lg:-mx-8 lg:px-8">
          <form
            onSubmit={handleSubmit}
            className="rounded-[8px] border-2 border-black bg-white p-2.5 text-black shadow-[4px_4px_0_0_#000] sm:border-4 sm:p-3.5 sm:shadow-[6px_6px_0_0_#000]"
          >
            {constraintsOpen && (
              <div className="mb-3 grid grid-cols-1 gap-3 border-b border-black/15 pb-3 sm:grid-cols-2">
                <div>
                  <p className="font-mono-tabular text-[10px] font-semibold uppercase tracking-wider text-black">
                    Max Bottles
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {LIMIT_OPTIONS.map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => setLimitOverride(opt.value)}
                        className={`lg-pill min-w-[34px] px-2 py-0.5 font-mono-tabular text-[10px] ${
                          limitOverride === opt.value ? 'lg-pill-active' : 'lg-pill-idle'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="font-mono-tabular text-[10px] font-semibold uppercase tracking-wider text-black">
                    Profile
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {GENDER_CONTEXTS.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setGenderContext(g.id)}
                        className={`lg-pill px-2.5 py-0.5 text-[10px] ${
                          genderContext === g.id ? 'lg-pill-active' : 'lg-pill-idle'
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="font-mono-tabular text-[10px] font-semibold uppercase tracking-wider text-black">
                    Climate
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {WEATHER_CONTEXTS.map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => setWeatherContext(w)}
                        className={`lg-pill px-2 py-0.5 text-[10px] ${
                          weatherContext === w ? 'lg-pill-active' : 'lg-pill-idle'
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="font-mono-tabular text-[10px] font-semibold uppercase tracking-wider text-black">
                    Occasion &amp; Avoid
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {OCCASION_CONTEXTS.map((occ) => (
                      <button
                        key={occ}
                        type="button"
                        onClick={() => setOccasionContext(occ)}
                        className={`lg-pill px-2 py-0.5 text-[10px] ${
                          occasionContext === occ ? 'lg-pill-active' : 'lg-pill-idle'
                        }`}
                      >
                        {occ}
                      </button>
                    ))}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {EXCLUDE_NOTE_OPTIONS.map((note) => {
                      const active = excludedNotes.includes(note);
                      return (
                        <button
                          key={note}
                          type="button"
                          onClick={() => toggleExcluded(note)}
                          className={`lg-pill px-2 py-0.5 text-[10px] ${
                            active ? 'border-2 border-black bg-black text-[#CCFF00]' : 'lg-pill-idle'
                          }`}
                        >
                          {active ? `No ${note}` : `Avoid ${note}`}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-end gap-2">
              <label htmlFor="fragask-question" className="sr-only">
                Message FragAsk
              </label>
              <textarea
                ref={textareaRef}
                id="fragask-question"
                rows={1}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask FragAsk anything… (Enter to send)"
                className="min-h-[44px] max-h-[160px] flex-1 resize-none rounded-[6px] border-2 border-black bg-[#F4F4F5] px-3 py-2.5 text-sm font-normal leading-snug text-black placeholder:text-[#475569] focus:bg-white focus:outline-none"
              />

              {streaming ? (
                <button
                  type="button"
                  onClick={stopGeneration}
                  aria-label="Stop response"
                  className="lg-btn inline-flex h-[44px] shrink-0 items-center gap-1.5 bg-black px-3.5 text-xs text-[#CCFF00]"
                >
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span className="hidden sm:inline">Stop</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!question.trim()}
                  aria-label="Send message"
                  className="lg-btn-primary inline-flex h-[44px] shrink-0 items-center gap-1.5 px-4 text-xs disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              )}
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  aria-expanded={constraintsOpen}
                  onClick={() => setConstraintsOpen((prev) => !prev)}
                  className="inline-flex min-h-[28px] items-center gap-1 rounded-[5px] border border-black bg-[#F4F4F5] px-2 font-mono-tabular text-[10px] font-medium uppercase text-black hover:bg-[#CCFF00]"
                >
                  <SlidersHorizontal className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Options</span>
                  {activeConstraintCount > 0 && (
                    <span className="rounded-[3px] border border-black bg-[#CCFF00] px-1 text-[9px]">
                      {activeConstraintCount}
                    </span>
                  )}
                  <ChevronDown
                    className={`h-3 w-3 transition-transform duration-150 ${
                      constraintsOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                <label className="inline-flex min-h-[28px] cursor-pointer items-center gap-1.5 rounded-[5px] border border-black bg-[#F4F4F5] px-2 font-mono-tabular text-[10px] font-medium uppercase text-black">
                  <input
                    type="checkbox"
                    checked={includePersonalContext}
                    onChange={(e) => setIncludePersonalContext(e.target.checked)}
                    className="h-3 w-3 rounded border border-black accent-black"
                  />
                  <span>Use shelf</span>
                </label>
              </div>

              <p className="hidden font-mono-tabular text-[10px] text-[#64748B] sm:block">
                Shift + Enter for new line
              </p>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
