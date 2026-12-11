import {
  ArrowRight,
  ArrowUp,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Mail,
  MapPin,
  RefreshCw,
  Search,
  Send,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  fetchCatalogFacets,
  fetchCatalogPage,
  fetchCatalogStatus,
  fetchDiscoverSections,
  fetchHousesDirectory,
  fetchPerfumersDirectory,
  submitContactMessage,
} from '../lib/api';
import type {
  AppView,
  CatalogFacets,
  CatalogStatus,
  Fragrance,
  HouseDirectoryItem,
} from '../types/fragrance';
import { FragranceImageFrame } from './FragranceImageFrame';
import { PerfumerPortrait } from './directory/PerfumerPortrait';

interface AboutViewProps {
  status: CatalogStatus | null;
  facets: CatalogFacets;
  shelfCount: number;
  wishlistCount: number;
  onNavigate: (view: AppView) => void;
  onSelectFragrance: (fragrance: Fragrance) => void;
  onSelectHouse: (houseName: string) => void;
}

const WEBSITE_CONTACT_EMAIL =
  (import.meta.env.VITE_CONTACT_EMAIL as string | undefined)?.trim() ||
  'fragrancelab.online@gmail.com';

const FOUNDER_NAME = 'Imrul Kayes Shihab';
const FOUNDER_ROLE = 'Founder of FragranceLab';
const FOUNDER_LOCATION = 'Dhaka, Bangladesh';
const FOUNDER_EMAIL = 'ikshihab2002@gmail.com';
const FOUNDER_GITHUB_URL = 'https://github.com/sikShihab';
const FOUNDER_LINKEDIN_URL = 'https://www.linkedin.com/in/syedimrulkayes';
const FOUNDER_PORTRAIT_SRC =
  '/assets/aistudio/602499243_3726339037660627_6711965647359134693_n__1___1__2513d975.jpg';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type ContactSubjectChoice =
  | 'General'
  | 'Catalog Addition'
  | 'Brand / Press'
  | 'Feedback / Bug'
  | 'Other';

function GitHubIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 0.5C5.37 0.5 0 5.87 0 12.5c0 5.31 3.44 9.81 8.21 11.4.6.11.82-.26.82-.58 0-.29-.01-1.05-.02-2.06-3.34.73-4.04-1.61-4.04-1.61-.55-1.39-1.34-1.76-1.34-1.76-1.09-.75.08-.73.08-.73 1.21.08 1.84 1.24 1.84 1.24 1.07 1.84 2.81 1.31 3.5 1 .11-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.12-.3-.54-1.52.12-3.18 0 0 1.01-.32 3.3 1.23a11.46 11.46 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23.66 1.66.24 2.88.12 3.18.77.84 1.24 1.91 1.24 3.22 0 4.61-2.81 5.62-5.49 5.92.43.37.81 1.1.81 2.22 0 1.6-.01 2.9-.01 3.29 0 .32.22.7.82.58C20.57 22.3 24 17.8 24 12.5 24 5.87 18.63 0.5 12 0.5Z" />
    </svg>
  );
}

function LinkedInIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286ZM5.337 7.433a2.062 2.062 0 1 1 0-4.125 2.062 2.062 0 0 1 0 4.125Zm1.782 13.019H3.555V9h3.564v11.452ZM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003Z" />
    </svg>
  );
}

export function AboutView({
  status,
  facets,
  shelfCount,
  wishlistCount,
  onNavigate,
  onSelectFragrance,
  onSelectHouse,
}: AboutViewProps) {
  const [localStatus, setLocalStatus] = useState<CatalogStatus | null>(status);
  const [localFacets, setLocalFacets] = useState<CatalogFacets>(facets);
  const [totalPerfumers, setTotalPerfumers] = useState<number | null>(
    facets.perfumers.length > 0 ? facets.perfumers.length : null
  );

  const [trendingSidebar, setTrendingSidebar] = useState<Fragrance[]>([]);
  const [popularPerfumes, setPopularPerfumes] = useState<Fragrance[]>([]);
  const [popularHouses, setPopularHouses] = useState<HouseDirectoryItem[]>([]);

  const [loadingArchive, setLoadingArchive] = useState(true);
  const [archiveError, setArchiveError] = useState<string | null>(null);

  const [indexQuery, setIndexQuery] = useState('');
  const [loadingIndex, setLoadingIndex] = useState(false);
  const [indexError, setIndexError] = useState<string | null>(null);

  const [copiedEmail, setCopiedEmail] = useState(false);
  const [founderPhotoFailed, setFounderPhotoFailed] = useState(false);

  // Contact form state
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [subjectChoice, setSubjectChoice] = useState<ContactSubjectChoice>('General');
  const [customSubject, setCustomSubject] = useState('');
  const [message, setMessage] = useState('');
  const [honeypotWebsite, setHoneypotWebsite] = useState('');
  const [sending, setSending] = useState(false);
  const [sentReceiptId, setSentReceiptId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const isSubmittingRef = useRef(false);
  const lastSubmittedSignatureRef = useRef<string | null>(null);

  useEffect(() => {
    if (status) setLocalStatus(status);
  }, [status]);

  useEffect(() => {
    setLocalFacets(facets);
  }, [facets]);

  const loadArchiveOverview = useCallback(async (signal?: AbortSignal) => {
    setLoadingArchive(true);
    setArchiveError(null);

    try {
      const [statusRes, facetsRes, secRes, perfRes] = await Promise.allSettled([
        status ? Promise.resolve(status) : fetchCatalogStatus(signal),
        facets.accords.length > 0 ? Promise.resolve(facets) : fetchCatalogFacets(signal),
        fetchDiscoverSections(signal),
        fetchPerfumersDirectory({ sort: 'count_desc', page: 1, pageSize: 1 }, signal),
      ]);

      if (signal?.aborted) return;

      let failedCount = 0;

      if (statusRes.status === 'fulfilled') {
        setLocalStatus(statusRes.value);
      } else {
        failedCount += 1;
      }

      if (facetsRes.status === 'fulfilled') {
        setLocalFacets(facetsRes.value);
      } else {
        failedCount += 1;
      }

      if (secRes.status === 'fulfilled') {
        setTrendingSidebar(secRes.value.trending.slice(0, 6));
      } else {
        failedCount += 1;
      }

      if (perfRes.status === 'fulfilled') {
        setTotalPerfumers(perfRes.value.total);
      } else {
        failedCount += 1;
      }

      if (failedCount === 4) {
        setArchiveError('Unable to reach the fragrance archive right now.');
      }
    } finally {
      if (!signal?.aborted) {
        setLoadingArchive(false);
      }
    }
  }, [facets, status]);

  useEffect(() => {
    const controller = new AbortController();
    void loadArchiveOverview(controller.signal);
    return () => controller.abort();
  }, [loadArchiveOverview]);

  const loadDirectoryIndex = useCallback(async (queryText: string, signal?: AbortSignal) => {
    setLoadingIndex(true);
    setIndexError(null);
    const trimmed = queryText.trim();

    try {
      const [perfumesRes, housesRes] = await Promise.allSettled([
        fetchCatalogPage(
          {
            q: trimmed,
            brand: '',
            perfumer: '',
            country: '',
            gender: 'all',
            category: 'all',
            accord: '',
            note: '',
            notes: [],
            yearMin: '',
            yearMax: '',
            minRating: '',
            minVotes: '',
            hasImage: false,
            sort: 'rating_count_desc',
            page: 1,
            pageSize: 24,
          },
          signal
        ),
        fetchHousesDirectory(
          {
            q: trimmed || undefined,
            sort: 'count_desc',
            page: 1,
            pageSize: 36,
          },
          signal
        ),
      ]);

      if (signal?.aborted) return;

      if (perfumesRes.status === 'fulfilled') {
        setPopularPerfumes(perfumesRes.value.items);
      }
      if (housesRes.status === 'fulfilled') {
        setPopularHouses(housesRes.value.items);
      }
      if (perfumesRes.status === 'rejected' && housesRes.status === 'rejected') {
        setIndexError('Unable to load the perfume and house index right now.');
      }
    } finally {
      if (!signal?.aborted) {
        setLoadingIndex(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void loadDirectoryIndex(indexQuery, controller.signal);
    }, indexQuery ? 240 : 0);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [indexQuery, loadDirectoryIndex]);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(WEBSITE_CONTACT_EMAIL);
      setCopiedEmail(true);
      toast('Website email copied');
      window.setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      toast.error('Copy unavailable — use the mail link directly.');
    }
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current) return;

    const cleanName = senderName.trim();
    const cleanEmail = senderEmail.trim().toLowerCase();
    const cleanTopic =
      subjectChoice === 'Other' ? customSubject.trim() || 'General Inquiry' : subjectChoice;
    const cleanMessage = message.trim();

    setFormError(null);

    if (cleanName.length < 1 || cleanName.length > 80) {
      setFormError('Please enter your name (up to 80 characters).');
      return;
    }
    if (!EMAIL_PATTERN.test(cleanEmail) || cleanEmail.length > 160) {
      setFormError('Please enter a valid reply email address.');
      return;
    }
    if (subjectChoice === 'Other' && cleanTopic.length < 2) {
      setFormError('Please enter a subject for your inquiry.');
      return;
    }
    if (cleanMessage.length < 10 || cleanMessage.length > 2000) {
      setFormError('Please write a message between 10 and 2,000 characters.');
      return;
    }

    const signature = `${cleanName.toLowerCase()}|${cleanEmail}|${cleanTopic.toLowerCase()}|${cleanMessage}`;
    if (lastSubmittedSignatureRef.current === signature) {
      setFormError('This inquiry was already submitted. Update your message to send another.');
      return;
    }

    isSubmittingRef.current = true;
    setSending(true);
    setSentReceiptId(null);

    try {
      const res = await submitContactMessage({
        name: cleanName,
        email: cleanEmail,
        topic: cleanTopic,
        message: cleanMessage,
        website: honeypotWebsite,
      });
      lastSubmittedSignatureRef.current = signature;
      setSentReceiptId(res.id);
      setSenderName('');
      setSenderEmail('');
      setCustomSubject('');
      setSubjectChoice('General');
      setMessage('');
      toast.success('Inquiry delivered to FragranceLab.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to send your inquiry right now.');
    } finally {
      isSubmittingRef.current = false;
      setSending(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1380px] overflow-x-clip px-3.5 py-6 sm:px-6 sm:py-10 lg:px-8">
      {/* Editorial Publication Header */}
      <header className="mb-7 border-b border-white/20 pb-5 sm:mb-9 sm:pb-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.18em] text-[#A1A1AA]">
              Independent Fragrance Archive &amp; Discovery Platform
            </p>
            <h1 className="mt-2 text-balance font-display text-4xl uppercase text-white [text-shadow:4px_4px_0_#000] sm:text-5xl lg:text-6xl">
              About FragranceLab
            </h1>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <a
              href="#founder-profile"
              className="lg-btn inline-flex min-h-[38px] items-center gap-1.5 px-3.5 py-1.5 text-[11px] whitespace-nowrap"
            >
              <span>Founder</span>
            </a>
            <a
              href="#contact-fragrancelab"
              className="lg-btn-primary inline-flex min-h-[38px] items-center gap-1.5 px-3.5 py-1.5 text-[11px] whitespace-nowrap"
            >
              <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Contact</span>
            </a>
          </div>
        </div>
      </header>

      {/* Main Two-Column Editorial Canvas + Encyclopedia Margin */}
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-start">
        {/* Left Main Editorial & Contact Column (8 cols) */}
        <div className="min-w-0 space-y-7 lg:col-span-8">
          <article className="lg-panel p-5 text-black sm:p-8">
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.16em] text-[#475569]">
              Editorial Overview
            </p>
            <h2 className="mt-1.5 text-balance font-display text-2xl uppercase text-black sm:text-3xl">
              An Organized Digital Archive for Fragrance Knowledge
            </h2>

            <div className="mt-5 max-w-[68ch] space-y-4 text-sm leading-relaxed text-[#334155] sm:text-[15px]">
              <p>
                FragranceLab is an independent fragrance encyclopedia and discovery platform created
                to bring structured perfumery knowledge together in one accessible digital archive.
                It connects individual fragrance compositions, perfume houses, master perfumers, and
                community-driven exploration without commercial clutter.
              </p>
              <p>
                Every entry in the archive is organized around transparent olfactory metadata —
                searchable top, heart, and base note pyramids, dominant accord families, release
                years, house heritage, formulation lineage, and real collector consensus — turning
                fragmented perfume information into clear, data-driven discovery.
              </p>
              <p>
                Built as an evolving reference for fragrance enthusiasts, collectors, and curious
                newcomers alike, FragranceLab also provides side-by-side note comparisons, personal
                wardrobe tracking, and accord analytics so readers can study scents methodically.
              </p>
            </div>

            <div className="mt-6 border-t border-black/15 pt-4">
              <p className="text-xs leading-relaxed text-[#475569]">
                <strong className="font-semibold text-black">Archive Policy:</strong> FragranceLab
                serves strictly as an independent informational archive, encyclopedia, and personal
                discovery tool. It does not retail, distribute, or manufacture perfumes.
              </p>
            </div>

            {/* Official Website Contact Information & On-Site Contact Form */}
            <section
              id="contact-fragrancelab"
              aria-labelledby="contact-heading"
              className="mt-8 border-t border-black/20 pt-7"
            >
              <p className="font-mono-tabular text-[11px] uppercase tracking-[0.16em] text-[#475569]">
                Official Correspondence
              </p>
              <h3
                id="contact-heading"
                className="mt-1 font-display text-xl uppercase text-black sm:text-2xl"
              >
                Website Mail &amp; Archive Inquiries
              </h3>
              <p className="mt-2 max-w-[64ch] text-xs leading-relaxed text-[#475569] sm:text-sm">
                For catalog additions, perfume house submissions, press correspondence, or database
                corrections, reach the editorial desk via official website mail or the inquiry form
                below.
              </p>

              {/* Official Website Email Strip (Clean hairline surface, responsive wrapping) */}
              <div className="mt-4 flex flex-col gap-3 rounded-[6px] border border-black/20 bg-[#F8FAFC] p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-black" aria-hidden="true" />
                  <a
                    href={`mailto:${WEBSITE_CONTACT_EMAIL}`}
                    className="min-w-0 break-all font-mono-tabular text-xs font-semibold text-black underline decoration-black/40 underline-offset-4 hover:decoration-black sm:break-normal sm:text-sm"
                  >
                    {WEBSITE_CONTACT_EMAIL}
                  </a>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    className="lg-btn inline-flex min-h-[34px] items-center gap-1.5 px-3 py-1 text-[11px] whitespace-nowrap"
                  >
                    {copiedEmail ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy Mail</span>
                      </>
                    )}
                  </button>
                  <a
                    href={`mailto:${WEBSITE_CONTACT_EMAIL}?subject=${encodeURIComponent('FragranceLab Archive Inquiry')}`}
                    className="lg-btn-primary inline-flex min-h-[34px] items-center gap-1.5 px-3 py-1 text-[11px] whitespace-nowrap"
                  >
                    <span>Open Mail</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>

              {/* Direct On-Site Contact Form */}
              <form onSubmit={handleContactSubmit} className="mt-6 space-y-4" noValidate>
                {/* Honeypot input hidden from users and assistive tech */}
                <div className="hidden" aria-hidden="true">
                  <label>
                    Website
                    <input
                      type="text"
                      name="website"
                      tabIndex={-1}
                      autoComplete="off"
                      value={honeypotWebsite}
                      onChange={(e) => setHoneypotWebsite(e.target.value)}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <label className="block text-xs font-medium text-[#1E293B]">
                    Your Name
                    <input
                      type="text"
                      name="name"
                      required
                      maxLength={80}
                      autoComplete="name"
                      value={senderName}
                      onChange={(e) => {
                        setSenderName(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder="Your name or house"
                      className="lg-input mt-1.5 h-10 w-full px-3 text-xs text-black"
                    />
                  </label>

                  <label className="block text-xs font-medium text-[#1E293B]">
                    Reply Email
                    <input
                      type="email"
                      name="email"
                      required
                      maxLength={160}
                      autoComplete="email"
                      value={senderEmail}
                      onChange={(e) => {
                        setSenderEmail(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder="you@example.com"
                      className="lg-input mt-1.5 h-10 w-full px-3 text-xs text-black"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <label className="block text-xs font-medium text-[#1E293B]">
                    Inquiry Subject
                    <select
                      name="topic"
                      value={subjectChoice}
                      onChange={(e) => {
                        setSubjectChoice(e.target.value as ContactSubjectChoice);
                        if (formError) setFormError(null);
                      }}
                      className="lg-input mt-1.5 h-10 w-full px-3 text-xs font-medium text-black"
                    >
                      <option value="General">General Inquiry</option>
                      <option value="Catalog Addition">Catalog / Perfume Submission</option>
                      <option value="Brand / Press">Brand &amp; Press Relations</option>
                      <option value="Feedback / Bug">Feedback or Data Correction</option>
                      <option value="Other">Specify Custom Subject</option>
                    </select>
                  </label>

                  {subjectChoice === 'Other' && (
                    <label className="block text-xs font-medium text-[#1E293B]">
                      Custom Subject
                      <input
                        type="text"
                        name="customSubject"
                        required
                        maxLength={80}
                        value={customSubject}
                        onChange={(e) => {
                          setCustomSubject(e.target.value);
                          if (formError) setFormError(null);
                        }}
                        placeholder="Enter inquiry subject"
                        className="lg-input mt-1.5 h-10 w-full px-3 text-xs text-black"
                      />
                    </label>
                  )}
                </div>

                <label className="block text-xs font-medium text-[#1E293B]">
                  <span className="flex items-center justify-between gap-2">
                    <span>Message</span>
                    <span className="font-mono-tabular text-[11px] font-normal text-[#475569]">
                      {message.length} / 2,000
                    </span>
                  </span>
                  <textarea
                    name="message"
                    required
                    minLength={10}
                    maxLength={2000}
                    rows={4}
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="Share perfume details, house press notes, attribution updates, or questions..."
                    className="lg-input mt-1.5 w-full p-3 text-xs text-black"
                  />
                </label>

                {formError && (
                  <p
                    role="alert"
                    className="rounded-[6px] border border-[#991B1B]/30 bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]"
                  >
                    {formError}
                  </p>
                )}

                {sentReceiptId && (
                  <div
                    role="status"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-black/25 bg-[#F4F4F5] px-3.5 py-2.5 text-xs text-black"
                  >
                    <span className="flex items-center gap-2 font-medium">
                      <Check className="h-4 w-4 shrink-0 text-[#15803D]" aria-hidden="true" />
                      <span>
                        Inquiry delivered to the FragranceLab inbox (Ref:{' '}
                        <span className="font-mono-tabular">{sentReceiptId}</span>).
                      </span>
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="font-mono-tabular text-[11px] text-[#475569]">
                    Stored securely for editorial review.
                  </span>
                  <button
                    type="submit"
                    disabled={sending}
                    className="lg-btn-primary inline-flex min-h-[40px] items-center gap-1.5 px-5 py-2 text-xs whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{sending ? 'Sending...' : 'Send Inquiry'}</span>
                  </button>
                </div>
              </form>
            </section>
          </article>

          {/* Editorial Founder Profile */}
          <section id="founder-profile" aria-labelledby="founder-heading">
            <div className="mb-3 border-b border-white/15 pb-2.5">
              <p className="font-mono-tabular text-[11px] uppercase tracking-[0.16em] text-[#A1A1AA]">
                Independent Maker
              </p>
              <h2
                id="founder-heading"
                className="mt-1 font-display text-2xl uppercase text-white sm:text-3xl"
              >
                About the Founder
              </h2>
            </div>

            <div className="lg-panel p-5 text-black sm:p-8">
              <div className="flex flex-col gap-6 md:flex-row md:items-start md:gap-8">
                {/* Editorial Portrait Frame */}
                <figure className="w-44 shrink-0 sm:w-48 md:w-52">
                  {!founderPhotoFailed ? (
                    <div className="aspect-[4/5] w-full overflow-hidden rounded-[6px] border border-black/20 bg-[#F4F4F5]">
                      <img
                        src={FOUNDER_PORTRAIT_SRC}
                        alt={`${FOUNDER_NAME}, ${FOUNDER_ROLE}`}
                        width={416}
                        height={520}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={() => setFounderPhotoFailed(true)}
                        className="h-full w-full object-cover object-[50%_24%]"
                      />
                    </div>
                  ) : (
                    <PerfumerPortrait
                      name={FOUNDER_NAME}
                      topAccord="woody"
                      disableAutoFetch
                      size="lg"
                    />
                  )}
                  <figcaption className="mt-2 font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-[#475569]">
                    {FOUNDER_NAME} · {FOUNDER_LOCATION}
                  </figcaption>
                </figure>

                {/* Founder Biography & Direct Channels */}
                <div className="min-w-0 flex-1">
                  <p className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#475569]">
                    {FOUNDER_ROLE}
                  </p>
                  <h3 className="mt-1 font-display text-2xl uppercase text-black sm:text-3xl">
                    {FOUNDER_NAME}
                  </h3>

                  <p className="mt-3.5 max-w-[62ch] text-sm leading-relaxed text-[#334155] sm:text-[15px]">
                    Imrul Kayes Shihab is the founder of FragranceLab, an independent fragrance
                    discovery and knowledge platform. A Computer Science and Engineering student and
                    software product builder, he&apos;s passionate about bringing fragrance
                    knowledge, technology, and data together to create a more accessible fragrance
                    community.
                  </p>

                  {/* Understated Contact List */}
                  <dl className="mt-5 grid grid-cols-1 gap-2.5 border-t border-black/15 pt-4 text-xs sm:grid-cols-2">
                    <div className="flex min-w-0 items-center gap-2 text-[#1E293B]">
                      <Mail className="h-4 w-4 shrink-0 text-[#475569]" aria-hidden="true" />
                      <dt className="sr-only">Founder Email</dt>
                      <dd className="min-w-0">
                        <a
                          href={`mailto:${FOUNDER_EMAIL}`}
                          className="break-all font-mono-tabular font-medium text-black underline decoration-black/35 underline-offset-4 hover:decoration-black sm:break-normal"
                        >
                          {FOUNDER_EMAIL}
                        </a>
                      </dd>
                    </div>

                    <div className="flex min-w-0 items-center gap-2 text-[#1E293B]">
                      <LinkedInIcon className="h-4 w-4 shrink-0 text-[#475569]" />
                      <dt className="sr-only">LinkedIn Profile</dt>
                      <dd className="min-w-0">
                        <a
                          href={FOUNDER_LINKEDIN_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex max-w-full items-center gap-1 font-mono-tabular font-medium text-black underline decoration-black/35 underline-offset-4 hover:decoration-black"
                        >
                          <span className="truncate">linkedin.com/in/syedimrulkayes</span>
                          <ExternalLink className="h-3 w-3 shrink-0 text-[#475569]" aria-hidden="true" />
                        </a>
                      </dd>
                    </div>

                    <div className="flex min-w-0 items-center gap-2 text-[#1E293B]">
                      <GitHubIcon className="h-4 w-4 shrink-0 text-[#475569]" />
                      <dt className="sr-only">GitHub Profile</dt>
                      <dd className="min-w-0">
                        <a
                          href={FOUNDER_GITHUB_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex max-w-full items-center gap-1 font-mono-tabular font-medium text-black underline decoration-black/35 underline-offset-4 hover:decoration-black"
                        >
                          <span className="truncate">github.com/sikShihab</span>
                          <ExternalLink className="h-3 w-3 shrink-0 text-[#475569]" aria-hidden="true" />
                        </a>
                      </dd>
                    </div>

                    <div className="flex min-w-0 items-center gap-2 text-[#1E293B]">
                      <MapPin className="h-4 w-4 shrink-0 text-[#475569]" aria-hidden="true" />
                      <dt className="sr-only">Location</dt>
                      <dd className="truncate font-mono-tabular text-[#334155]">
                        {FOUNDER_LOCATION}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-black/10 pt-4">
                    <button
                      type="button"
                      onClick={() => onNavigate('perfumers')}
                      className="lg-btn inline-flex min-h-[36px] items-center gap-1.5 px-3.5 py-1.5 text-[11px] whitespace-nowrap"
                    >
                      <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Master Perfumers</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('houses')}
                      className="lg-btn inline-flex min-h-[36px] items-center gap-1.5 px-3.5 py-1.5 text-[11px] whitespace-nowrap"
                    >
                      <span>Perfume Houses</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Right Margin Sidebar (4 cols) — Live Perfume Encyclopedia & Trending Archive */}
        <aside className="min-w-0 space-y-6 lg:col-span-4">
          {/* Live Perfume Encyclopedia Statistics */}
          <section className="lg-panel p-5 text-black sm:p-6" aria-labelledby="encyclopedia-stats-heading">
            <div className="flex items-center justify-between border-b border-black/20 pb-3">
              <h2
                id="encyclopedia-stats-heading"
                className="font-mono-tabular text-xs font-bold uppercase tracking-[0.14em] text-black"
              >
                Perfume Encyclopedia
              </h2>
              {archiveError && (
                <button
                  type="button"
                  onClick={() => void loadArchiveOverview()}
                  className="inline-flex items-center gap-1 font-mono-tabular text-[10px] font-semibold uppercase text-black underline underline-offset-4"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              )}
            </div>

            {localStatus === null && loadingArchive ? (
              <div className="mt-4 space-y-3" aria-busy="true">
                {[1, 2, 3, 4, 5].map((n) => (
                  <div key={n} className="h-5 animate-pulse rounded-[4px] bg-[#E4E4E7]" />
                ))}
              </div>
            ) : localStatus === null ? (
              <div className="mt-4 rounded-[6px] border border-black/15 bg-[#F8FAFC] p-3 text-xs text-[#475569]">
                <p>{archiveError || 'Unable to reach the fragrance archive right now.'}</p>
                <button
                  type="button"
                  onClick={() => void loadArchiveOverview()}
                  className="mt-2 font-mono-tabular text-[11px] font-semibold uppercase text-black underline underline-offset-4"
                >
                  Reload Statistics
                </button>
              </div>
            ) : localStatus.totalFragrances === 0 ? (
              <p className="mt-4 text-xs text-[#475569]">
                No catalog records are currently indexed in this archive instance.
              </p>
            ) : (
              <dl className="mt-3 divide-y divide-black/10 text-xs">
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-[#475569]">Perfumes Indexed</dt>
                  <dd className="font-mono-tabular font-semibold text-black">
                    {localStatus.totalFragrances.toLocaleString()}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-[#475569]">Fragrance Houses</dt>
                  <dd className="font-mono-tabular font-semibold text-black">
                    {(localStatus.totalBrands || localFacets.brands.length).toLocaleString()}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-[#475569]">Master Perfumers</dt>
                  <dd className="font-mono-tabular font-semibold text-black">
                    {totalPerfumers !== null
                      ? totalPerfumers.toLocaleString()
                      : localFacets.perfumers.length.toLocaleString()}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-[#475569]">Accord Families</dt>
                  <dd className="font-mono-tabular font-semibold text-black">
                    {localFacets.accords.length.toLocaleString()}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-[#475569]">Catalog Notes</dt>
                  <dd className="font-mono-tabular font-semibold text-black">
                    {localFacets.notes.length.toLocaleString()}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-[#475569]">Bottle Image References</dt>
                  <dd className="font-mono-tabular font-semibold text-black">
                    {localStatus.totalImageReferences.toLocaleString()}
                  </dd>
                </div>
              </dl>
            )}
          </section>

          {/* Wardrobe / Archive Navigation */}
          <section className="lg-panel p-5 text-black sm:p-6" aria-label="Wardrobe quick access">
            <h2 className="font-mono-tabular text-xs font-bold uppercase tracking-[0.14em] text-black">
              Personal Wardrobe
            </h2>
            <p className="mt-1.5 text-xs text-[#475569]">
              <span className="font-mono-tabular font-semibold text-black">{shelfCount}</span> owned{' '}
              {shelfCount === 1 ? 'bottle' : 'bottles'} ·{' '}
              <span className="font-mono-tabular font-semibold text-black">{wishlistCount}</span> on
              Next Buy
            </p>
            <div className="mt-3.5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('shelf')}
                className="lg-btn-primary inline-flex min-h-[38px] items-center justify-center px-3 text-[11px] whitespace-nowrap"
              >
                Open Shelf
              </button>
              <button
                type="button"
                onClick={() => onNavigate('catalog')}
                className="lg-btn inline-flex min-h-[38px] items-center justify-center px-3 text-[11px] whitespace-nowrap"
              >
                Browse Archive
              </button>
            </div>
          </section>

          {/* Trending in Archive (Connected to /api/discover/sections) */}
          <section className="lg-panel p-5 text-black sm:p-6" aria-labelledby="trending-sidebar-heading">
            <div className="flex items-center justify-between border-b border-black/20 pb-2.5">
              <h2
                id="trending-sidebar-heading"
                className="font-mono-tabular text-xs font-bold uppercase tracking-[0.14em] text-black"
              >
                Trending in Archive
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('catalog')}
                className="font-mono-tabular text-[10px] font-semibold uppercase text-[#475569] underline-offset-4 hover:text-black hover:underline"
              >
                View All
              </button>
            </div>

            {loadingArchive && trendingSidebar.length === 0 ? (
              <div className="mt-3 space-y-2.5" aria-busy="true">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-12 animate-pulse rounded-[4px] bg-[#E4E4E7]" />
                ))}
              </div>
            ) : archiveError && trendingSidebar.length === 0 ? (
              <div className="mt-3 text-xs text-[#475569]">
                <p>Trending entries are currently unavailable.</p>
                <button
                  type="button"
                  onClick={() => void loadArchiveOverview()}
                  className="mt-2 font-mono-tabular text-[11px] font-semibold uppercase text-black underline underline-offset-4"
                >
                  Retry
                </button>
              </div>
            ) : trendingSidebar.length === 0 ? (
              <p className="mt-3 text-xs text-[#475569]">No trending perfumes returned yet.</p>
            ) : (
              <div className="mt-2 divide-y divide-black/10">
                {trendingSidebar.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectFragrance(item)}
                    className="flex w-full items-center gap-3 rounded-[4px] py-2.5 text-left transition-colors hover:bg-[#F4F4F5]"
                  >
                    <div className="w-10 shrink-0">
                      <FragranceImageFrame
                        name={item.name}
                        brandName={item.brandName}
                        image={item.image}
                        size="thumb"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-mono-tabular text-[10px] font-medium uppercase text-[#475569]">
                        {item.brandName}
                      </p>
                      <p className="truncate font-display text-base uppercase leading-tight text-black">
                        {item.name}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>

      {/* Archive Index: Most Popular Perfumes & Most Popular Houses */}
      <section className="mt-9 space-y-7 border-t border-white/20 pt-8 sm:mt-11 sm:pt-10">
        {/* Live Index Search Bar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.16em] text-[#A1A1AA]">
              Archive Directory Index
            </p>
            <h2 className="mt-1 font-display text-2xl uppercase text-white sm:text-3xl">
              Explore Popular Entries
            </h2>
          </div>

          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={indexQuery}
              onChange={(e) => setIndexQuery(e.target.value)}
              placeholder="Filter perfumes or houses..."
              aria-label="Filter popular perfumes and houses"
              className="lg-input h-10 w-full pl-9 pr-9 text-xs text-black"
            />
            {indexQuery && (
              <button
                type="button"
                onClick={() => setIndexQuery('')}
                aria-label="Clear index filter"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#475569] hover:text-black"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Most Popular Perfumes */}
        <div className="lg-panel p-5 text-black sm:p-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-black/20 pb-3">
            <div>
              <h3 className="font-display text-2xl uppercase text-black">
                Most Popular Perfumes
              </h3>
              <p className="mt-0.5 text-xs text-[#475569]">
                Ordered by documented community votes across the archive
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('catalog')}
              className="font-mono-tabular text-[11px] font-semibold uppercase text-black underline underline-offset-4 whitespace-nowrap"
            >
              Open Full Archive →
            </button>
          </div>

          {loadingIndex && popularPerfumes.length === 0 ? (
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <div key={n} className="h-7 animate-pulse rounded-[4px] bg-[#E4E4E7]" />
              ))}
            </div>
          ) : indexError && popularPerfumes.length === 0 ? (
            <div className="mt-4 text-xs text-[#475569]">
              <p>{indexError}</p>
              <button
                type="button"
                onClick={() => void loadDirectoryIndex(indexQuery)}
                className="mt-2 font-mono-tabular text-[11px] font-semibold uppercase text-black underline underline-offset-4"
              >
                Retry
              </button>
            </div>
          ) : popularPerfumes.length === 0 ? (
            <p className="mt-4 text-xs text-[#475569]">
              No perfumes matched &ldquo;{indexQuery}&rdquo; in the archive.
            </p>
          ) : (
            <ol className="mt-4 grid grid-cols-1 gap-x-5 gap-y-2 text-xs sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {popularPerfumes.slice(0, 24).map((item, idx) => (
                <li key={item.id} className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onSelectFragrance(item)}
                    className="group flex w-full min-h-[32px] items-baseline gap-2 rounded-[4px] px-1.5 py-1 text-left transition-colors hover:bg-[#F4F4F5]"
                  >
                    <span className="shrink-0 font-mono-tabular text-[11px] text-[#475569]">
                      {idx + 1}.
                    </span>
                    <span className="min-w-0 flex-1 truncate font-medium text-black group-hover:underline">
                      {item.name}{' '}
                      <span className="font-normal text-[#475569]">· {item.brandName}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </div>

        {/* Most Popular Houses */}
        <div className="lg-panel p-5 text-black sm:p-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-black/20 pb-3">
            <div>
              <h3 className="font-display text-2xl uppercase text-black">
                Most Popular Houses
              </h3>
              <p className="mt-0.5 text-xs text-[#475569]">
                Ordered by cataloged releases per fragrance house
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('houses')}
              className="font-mono-tabular text-[11px] font-semibold uppercase text-black underline underline-offset-4 whitespace-nowrap"
            >
              Browse All Houses →
            </button>
          </div>

          {loadingIndex && popularHouses.length === 0 ? (
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6" aria-busy="true">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => (
                <div key={n} className="h-7 animate-pulse rounded-[4px] bg-[#E4E4E7]" />
              ))}
            </div>
          ) : indexError && popularHouses.length === 0 ? (
            <div className="mt-4 text-xs text-[#475569]">
              <p>{indexError}</p>
              <button
                type="button"
                onClick={() => void loadDirectoryIndex(indexQuery)}
                className="mt-2 font-mono-tabular text-[11px] font-semibold uppercase text-black underline underline-offset-4"
              >
                Retry
              </button>
            </div>
          ) : popularHouses.length === 0 ? (
            <p className="mt-4 text-xs text-[#475569]">
              No fragrance houses matched &ldquo;{indexQuery}&rdquo;.
            </p>
          ) : (
            <ol className="mt-4 grid grid-cols-1 gap-x-4 gap-y-1.5 text-xs sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              {popularHouses.slice(0, 36).map((house, idx) => (
                <li key={house.name} className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onSelectHouse(house.name)}
                    className="group flex w-full min-h-[32px] items-baseline justify-between gap-2 rounded-[4px] px-1.5 py-1 text-left transition-colors hover:bg-[#F4F4F5]"
                  >
                    <span className="flex min-w-0 items-baseline gap-1.5">
                      <span className="shrink-0 font-mono-tabular text-[11px] text-[#475569]">
                        {idx + 1}.
                      </span>
                      <span className="truncate font-medium text-black group-hover:underline">
                        {house.name}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono-tabular text-[10px] text-[#64748B]">
                      {house.fragranceCount}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </div>

        {/* Bottom Editorial Return */}
        <div className="flex flex-col items-center gap-3 pt-2 text-center">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="lg-btn inline-flex min-h-[38px] items-center gap-1.5 px-4 py-1.5 text-xs whitespace-nowrap"
          >
            <ArrowUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Jump to the top</span>
          </button>
          <p className="font-mono-tabular text-[11px] text-[#A1A1AA]">
            © {new Date().getFullYear()} FragranceLab · Independent Fragrance Archive by{' '}
            {FOUNDER_NAME}.
          </p>
        </div>
      </section>
    </div>
  );
}
