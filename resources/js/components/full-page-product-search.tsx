import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import './full-page-product-search.css';

export type FullPageSearchProduct = {
    name: string;
    description?: string | null;
    base_price?: string | number | null;
    sale_price?: string | number | null;
    price?: string | number | null;
    category?: { name: string; slug?: string } | null;
    shop?: { name?: string | null } | null;
};

export type FullPageSearchCategory = {
    name: string;
    slug: string;
};

export type FullPageSearchSelection = { type: 'query'; value: string } | { type: 'category'; value: string };

type TrendingItem = {
    term: string;
    category: string;
    change: number;
    points: number[];
};

type SearchOption = {
    id: string;
    type: 'query' | 'category';
    value: string;
    label: string;
    detail?: string;
    kind: 'recent' | 'trending' | 'product' | 'category';
    category?: string;
    price?: string;
    change?: number;
    points?: number[];
    rank?: number;
};

type Props = {
    products?: FullPageSearchProduct[];
    categories?: FullPageSearchCategory[];
    query?: string;
    appearance?: 'default' | 'products';
    triggerLabel?: string;
    onSelect: (selection: FullPageSearchSelection) => void;
    onFilter?: () => void;
    filterActive?: boolean;
    filterLabel?: string;
    filterExpanded?: boolean;
    filterControls?: string;
    filterClassName?: string;
    className?: string;
};

const TRENDING: TrendingItem[] = [
    { term: 'farm boots', category: 'Farm & Garden', change: 18, points: [4, 7, 5, 9, 8, 12, 14] },
    { term: 'organic fertilizer', category: 'Farm & Garden', change: 14, points: [3, 5, 4, 8, 7, 10, 13] },
    { term: 'rice seeds', category: 'Seeds', change: 11, points: [2, 4, 6, 5, 8, 9, 11] },
    { term: 'solar lights', category: 'Home & Living', change: 8, points: [3, 4, 3, 6, 7, 8, 9] },
    { term: 'water pump', category: 'Tools', change: 6, points: [2, 3, 5, 4, 6, 7, 8] },
];

const PRODUCTS: FullPageSearchProduct[] = [
    { name: 'Waterproof Farm Boots', category: { name: 'Farm & Garden' }, price: 522 },
    { name: 'Organic Garden Fertilizer', category: { name: 'Farm & Garden' }, price: 280 },
];

const CATEGORIES: FullPageSearchCategory[] = [
    { name: 'Farm & Garden', slug: 'farm-garden' },
    { name: 'Seeds', slug: 'seeds' },
    { name: 'Home & Living', slug: 'home-living' },
    { name: 'Tools', slug: 'tools' },
];

const DEFAULT_RECENT = ['farm boots', 'organic fertilizer', 'rice seeds'];
const RECENT_STORAGE_KEY = 'bsabshop-full-page-search-history';

function loadRecent(): string[] {
    try {
        if (typeof window === 'undefined') return DEFAULT_RECENT;
        const stored = window.localStorage.getItem(RECENT_STORAGE_KEY);
        if (stored === null) return DEFAULT_RECENT;
        const parsed: unknown = JSON.parse(stored);
        return Array.isArray(parsed) ? parsed.filter((term): term is string => typeof term === 'string').slice(0, 6) : [];
    } catch (error) {
        console.warn('Could not load full-page search history.', error);
        return DEFAULT_RECENT;
    }
}

function matchesTerms(value: string, query: string): boolean {
    const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const normalized = value.toLowerCase();
    return terms.every((term) => normalized.includes(term));
}

function highlightMatches(value: string, query: string) {
    const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (!terms.length) return value;

    const ranges: Array<[number, number]> = [];
    for (const term of terms) {
        let start = 0;
        while (start < value.length) {
            const index = value.toLowerCase().indexOf(term, start);
            if (index < 0) break;
            ranges.push([index, index + term.length]);
            start = index + term.length;
        }
    }

    if (!ranges.length) return value;
    ranges.sort((a, b) => a[0] - b[0]);
    const merged = ranges.reduce<Array<[number, number]>>((result, range) => {
        const previous = result.at(-1);
        if (previous && range[0] <= previous[1]) previous[1] = Math.max(previous[1], range[1]);
        else result.push([...range]);
        return result;
    }, []);

    const parts = [];
    let cursor = 0;
    for (const [start, end] of merged) {
        if (start > cursor) parts.push(value.slice(cursor, start));
        parts.push(<mark key={`${start}-${end}`}>{value.slice(start, end)}</mark>);
        cursor = end;
    }
    if (cursor < value.length) parts.push(value.slice(cursor));
    return parts;
}

function formatPrice(product: FullPageSearchProduct): string | undefined {
    const amount = product.sale_price ?? product.price ?? product.base_price;
    if (amount === null || amount === undefined || amount === '') return undefined;
    const numeric = Number(amount);
    return Number.isFinite(numeric) ? `₱${numeric.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : String(amount);
}

function SearchIcon({ size = 19 }: { size?: number }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
        </svg>
    );
}

function CategoryIcon() {
    return (
        <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <rect x="3" y="3" width="7" height="7" rx="1.5" />
            <rect x="14" y="3" width="7" height="7" rx="1.5" />
            <rect x="3" y="14" width="7" height="7" rx="1.5" />
            <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
    );
}

function TrendSparkline({ points }: { points: number[] }) {
    const max = Math.max(...points);
    const coordinates = points
        .map((point, index) => {
            const x = (index / Math.max(points.length - 1, 1)) * 48;
            const y = 16 - (point / max) * 14;
            return `${x},${y}`;
        })
        .join(' ');

    return (
        <svg className="full-search-sparkline" viewBox="0 0 48 18" aria-hidden="true">
            <polyline points={coordinates} />
        </svg>
    );
}

export default function FullPageProductSearch({
    products,
    categories,
    query = '',
    appearance = 'default',
    triggerLabel = 'Search...',
    onSelect,
    onFilter,
    filterActive = false,
    filterLabel = 'Open filter options',
    filterExpanded,
    filterControls,
    filterClassName = '',
    className = '',
}: Props) {
    const productData = products ?? PRODUCTS;
    const categoryData = categories ?? CATEGORIES;
    const triggerRef = useRef<HTMLButtonElement>(null);
    const shellRef = useRef<HTMLDivElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const scrollLock = useRef<{ scrollY: number; body: string[]; htmlOverflow: string } | null>(null);
    const animationTimer = useRef<number | null>(null);
    const restoreFocusOnClose = useRef(true);
    const [phase, setPhase] = useState<'closed' | 'opening' | 'open' | 'closing'>('closed');
    const [sourceRect, setSourceRect] = useState<DOMRect | null>(null);
    const [search, setSearch] = useState(query);
    const [recent, setRecent] = useState<string[]>(loadRecent);
    const [activeIndex, setActiveIndex] = useState(-1);
    const isOpen = phase !== 'closed';

    const groups = useMemo(() => {
        const recentOptions: SearchOption[] = recent
            .filter((term) => matchesTerms(term, search))
            .slice(0, 6)
            .map((term, index) => ({
                id: `recent-${index}`,
                type: 'query',
                value: term,
                label: term,
                kind: 'recent',
            }));
        const trendingOptions: SearchOption[] = TRENDING.filter((item) => matchesTerms(`${item.term} ${item.category}`, search)).map(
            (item, index) => ({
                id: `trending-${index}`,
                type: 'query',
                value: item.term,
                label: item.term,
                category: item.category,
                change: item.change,
                points: item.points,
                kind: 'trending',
                rank: index + 1,
            }),
        );
        const productOptions: SearchOption[] = productData
            .filter(
                (product) =>
                    search.trim() !== '' &&
                    matchesTerms([product.name, product.description, product.category?.name, product.shop?.name].filter(Boolean).join(' '), search),
            )
            .slice(0, 8)
            .map((product, index) => ({
                id: `product-${index}`,
                type: 'query',
                value: product.name,
                label: product.name,
                category: product.category?.name,
                price: formatPrice(product),
                kind: 'product',
            }));
        const categoryOptions: SearchOption[] = categoryData
            .filter((category) => matchesTerms(`${category.name} ${category.slug}`, search))
            .slice(0, 8)
            .map((category, index) => ({
                id: `category-${index}`,
                type: 'category',
                value: category.slug,
                label: category.name,
                detail: 'Browse category',
                kind: 'category',
                rank: index + 1,
            }));

        return { recent: recentOptions, trending: trendingOptions, products: productOptions, categories: categoryOptions };
    }, [categoryData, productData, recent, search]);

    const options = useMemo(() => [...groups.recent, ...groups.trending, ...groups.products, ...groups.categories], [groups]);
    const liveCount = groups.products.length + groups.categories.length;

    const persistRecent = useCallback(
        (term: string) => {
            const next = [term, ...recent.filter((item) => item.toLowerCase() !== term.toLowerCase())].slice(0, 6);
            setRecent(next);
            try {
                window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
            } catch (error) {
                console.warn('Could not save full-page search history.', error);
            }
        },
        [recent],
    );

    const restoreScroll = useCallback(() => {
        const previous = scrollLock.current;
        if (!previous) return;
        document.documentElement.style.overflow = previous.htmlOverflow;
        ['position', 'top', 'left', 'right', 'width', 'overflow'].forEach((property, index) => {
            document.body.style.setProperty(property, previous.body[index]);
        });
        window.scrollTo(0, previous.scrollY);
        scrollLock.current = null;
    }, []);

    const finishClose = useCallback(() => {
        if (animationTimer.current !== null) window.clearTimeout(animationTimer.current);
        animationTimer.current = null;
        setPhase('closed');
        restoreScroll();
        if (restoreFocusOnClose.current) {
            window.requestAnimationFrame(() => triggerRef.current?.focus({ preventScroll: true }));
        }
    }, [restoreScroll]);

    const openSearch = useCallback(() => {
        if (!triggerRef.current || phase !== 'closed') return;
        const source = appearance === 'products' ? shellRef.current : triggerRef.current;
        if (!source) return;
        const rect = source.getBoundingClientRect();
        setSourceRect(rect);
        setSearch(query);
        scrollLock.current = {
            scrollY: window.scrollY,
            htmlOverflow: document.documentElement.style.overflow,
            body: [
                document.body.style.position,
                document.body.style.top,
                document.body.style.left,
                document.body.style.right,
                document.body.style.width,
                document.body.style.overflow,
            ],
        };
        document.documentElement.style.overflow = 'hidden';
        document.body.style.position = 'fixed';
        document.body.style.top = `-${scrollLock.current.scrollY}px`;
        document.body.style.left = '0';
        document.body.style.right = '0';
        document.body.style.width = '100%';
        document.body.style.overflow = 'hidden';
        restoreFocusOnClose.current = true;
        setActiveIndex(-1);
        setPhase('opening');
    }, [appearance, phase, query]);

    const closeSearch = useCallback(
        (restoreFocus = true) => {
            restoreFocusOnClose.current = restoreFocus;
            if (phase === 'open' || phase === 'opening') setPhase('closing');
        },
        [phase],
    );

    const choose = useCallback(
        (type: FullPageSearchSelection['type'], value: string, label = value) => {
            const normalized = label.trim();
            if (!normalized) return;
            persistRecent(normalized);
            closeSearch();
            onSelect({ type, value });
        },
        [closeSearch, onSelect, persistRecent],
    );

    useEffect(() => {
        if (phase === 'opening') {
            window.requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
        }
    }, [phase]);

    useEffect(() => {
        setActiveIndex(-1);
    }, [search]);

    useEffect(() => {
        const handleGlobalKeyDown = (event: KeyboardEvent) => {
            if (phase !== 'closed' || event.key !== '/') return;
            const target = event.target;
            if (target instanceof HTMLElement && (target.isContentEditable || target.matches('input, textarea, select'))) return;
            event.preventDefault();
            openSearch();
        };

        document.addEventListener('keydown', handleGlobalKeyDown);
        return () => document.removeEventListener('keydown', handleGlobalKeyDown);
    }, [openSearch, phase]);

    useLayoutEffect(() => {
        const panel = panelRef.current;
        if (!panel || !sourceRect || (phase !== 'opening' && phase !== 'closing')) return;

        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const rectStyles = () => {
            panel.style.top = `${sourceRect.top}px`;
            panel.style.left = `${sourceRect.left}px`;
            panel.style.width = `${sourceRect.width}px`;
            panel.style.height = `${sourceRect.height}px`;
            panel.style.borderRadius = '999px';
        };
        const fullStyles = () => {
            panel.style.top = '0px';
            panel.style.left = '0px';
            panel.style.width = '100vw';
            panel.style.height = '100dvh';
            panel.style.borderRadius = '0px';
        };

        panel.style.transition = 'none';
        if (phase === 'opening') rectStyles();
        else fullStyles();
        void panel.offsetWidth;

        const frame = window.requestAnimationFrame(() => {
            panel.style.transition = reducedMotion
                ? 'none'
                : 'top 400ms ease-out, left 400ms ease-out, width 400ms ease-out, height 400ms ease-out, border-radius 400ms ease-out';
            if (phase === 'opening') fullStyles();
            else rectStyles();
            if (reducedMotion) {
                if (phase === 'opening') setPhase('open');
                else finishClose();
            }
        });
        animationTimer.current = window.setTimeout(
            () => {
                if (phase === 'opening') setPhase('open');
                else finishClose();
            },
            reducedMotion ? 0 : 450,
        );

        return () => {
            window.cancelAnimationFrame(frame);
            if (animationTimer.current !== null) window.clearTimeout(animationTimer.current);
            animationTimer.current = null;
        };
    }, [finishClose, phase, sourceRect]);

    useEffect(() => () => restoreScroll(), [restoreScroll]);

    function handleInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
        if (event.key === 'Escape') {
            event.preventDefault();
            closeSearch();
        } else if (event.key === 'ArrowDown' && options.length) {
            event.preventDefault();
            setActiveIndex((index) => (index < 0 ? 0 : (index + 1) % options.length));
        } else if (event.key === 'ArrowUp' && options.length) {
            event.preventDefault();
            setActiveIndex((index) => (index < 0 ? options.length - 1 : (index - 1 + options.length) % options.length));
        } else if (event.key === 'Enter') {
            event.preventDefault();
            const active = options[activeIndex];
            if (active) choose(active.type, active.value, active.label);
            else if (search.trim()) choose('query', search.trim());
        }
    }

    function removeRecent(term: string) {
        const next = recent.filter((item) => item !== term);
        setRecent(next);
        try {
            window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
        } catch (error) {
            console.warn('Could not update full-page search history.', error);
        }
    }

    function clearRecent() {
        setRecent([]);
        try {
            window.localStorage.setItem(RECENT_STORAGE_KEY, '[]');
        } catch (error) {
            console.warn('Could not clear full-page search history.', error);
        }
    }

    function renderOption(option: SearchOption, index: number) {
        const active = activeIndex === index;
        const optionButton = (
            <button
                key={option.id}
                id={option.id}
                type="button"
                role="option"
                aria-selected={active}
                className={`full-search-option${active ? 'is-active' : ''}`}
                onMouseEnter={() => setActiveIndex(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(option.type, option.value, option.label)}
            >
                {option.kind === 'trending' && (
                    <span className={`full-search-rank ${(option.rank ?? index + 1) <= 3 ? 'is-top' : ''}`}>{option.rank ?? index + 1}</span>
                )}
                {option.kind === 'category' && (
                    <span className="full-search-category-icon">
                        <CategoryIcon />
                    </span>
                )}
                <span className="full-search-option-copy">
                    <span className="full-search-option-title">{highlightMatches(option.label, search)}</span>
                    {option.kind === 'product' && (
                        <span className="full-search-option-detail">
                            {[option.category && highlightMatches(option.category, search), option.price].filter(Boolean).map((part, partIndex) => (
                                <span key={partIndex}>{part}</span>
                            ))}
                        </span>
                    )}
                    {option.kind === 'category' && <span className="full-search-option-detail">{option.detail}</span>}
                </span>
                {option.kind === 'trending' && (
                    <>
                        <span className="full-search-tag">{highlightMatches(option.category || '', search)}</span>
                        <TrendSparkline points={option.points || []} />
                        <span className="full-search-change">+{option.change}%</span>
                    </>
                )}
                {option.kind === 'category' && <span className="full-search-chip-label">Browse</span>}
            </button>
        );

        if (option.kind !== 'recent') return optionButton;
        return (
            <div className="full-search-recent-row" role="presentation" key={option.id}>
                {optionButton}
                <button
                    type="button"
                    className="full-search-remove"
                    aria-label={`Remove ${option.label} from recent searches`}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => removeRecent(option.label)}
                >
                    <span aria-hidden="true">×</span>
                </button>
            </div>
        );
    }

    const optionIndex = new Map(options.map((option, index) => [option.id, index]));
    const panel =
        isOpen && sourceRect ? (
            <div
                ref={panelRef}
                id="full-page-search-dialog"
                className="full-search-panel"
                role="dialog"
                aria-modal="true"
                aria-label="Search products and categories"
                style={{
                    top: sourceRect.top,
                    left: sourceRect.left,
                    width: sourceRect.width,
                    height: sourceRect.height,
                    borderRadius: '999px',
                }}
                onTransitionEnd={(event) => {
                    if (event.target !== panelRef.current || event.propertyName !== 'border-radius') return;
                    if (phase === 'opening') setPhase('open');
                    if (phase === 'closing') finishClose();
                }}
                onBlur={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) closeSearch(false);
                }}
                onMouseDown={(event) => {
                    if ((event.target as HTMLElement).closest('.full-search-results')) event.preventDefault();
                }}
            >
                <header className="full-search-header">
                    <span className="full-search-header-icon">
                        <SearchIcon size={22} />
                    </span>
                    <input
                        ref={inputRef}
                        type="search"
                        role="combobox"
                        aria-label="Search products and categories"
                        aria-autocomplete="list"
                        aria-expanded="true"
                        aria-controls="full-search-results"
                        aria-activedescendant={activeIndex >= 0 ? options[activeIndex]?.id : undefined}
                        className="full-search-input"
                        placeholder="Search..."
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        onKeyDown={handleInputKeyDown}
                    />
                    {search && (
                        <button
                            type="button"
                            className="full-search-clear"
                            aria-label="Clear search"
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => {
                                setSearch('');
                                inputRef.current?.focus({ preventScroll: true });
                            }}
                        >
                            ×
                        </button>
                    )}
                    <button type="button" className="full-search-close" onClick={() => closeSearch()}>
                        Close
                    </button>
                </header>

                <main className="full-search-content">
                    <div id="full-search-results" className="full-search-results" role="listbox" aria-label="Search results">
                        {!search.trim() ? (
                            <>
                                <section className="full-search-section">
                                    <div className="full-search-section-heading">
                                        <h2>Recent</h2>
                                        {recent.length > 0 && (
                                            <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={clearRecent}>
                                                Clear all
                                            </button>
                                        )}
                                    </div>
                                    {groups.recent.length ? (
                                        <div className="full-search-recent-list">
                                            {groups.recent.map((option) => renderOption(option, optionIndex.get(option.id) ?? -1))}
                                        </div>
                                    ) : (
                                        <p className="full-search-muted">No recent searches yet.</p>
                                    )}
                                </section>
                                <section className="full-search-section">
                                    <div className="full-search-section-heading">
                                        <h2>Trending now</h2>
                                    </div>
                                    <div className="full-search-trending-list">
                                        {groups.trending.map((option) => renderOption(option, optionIndex.get(option.id) ?? -1))}
                                    </div>
                                </section>
                                <section className="full-search-section">
                                    <div className="full-search-section-heading">
                                        <h2>Browse categories</h2>
                                    </div>
                                    <div className="full-search-category-list">
                                        {groups.categories.map((option) => renderOption(option, optionIndex.get(option.id) ?? -1))}
                                    </div>
                                </section>
                            </>
                        ) : (
                            <>
                                <div className="full-search-live-heading">
                                    <span className="full-search-live-dot" />
                                    <h2>Live results</h2>
                                    <span className="full-search-count">{liveCount} matches</span>
                                </div>
                                {!!groups.recent.length && (
                                    <section className="full-search-section">
                                        <div className="full-search-section-heading">
                                            <h2>Recent</h2>
                                        </div>
                                        <div className="full-search-recent-list">
                                            {groups.recent.map((option) => renderOption(option, optionIndex.get(option.id) ?? -1))}
                                        </div>
                                    </section>
                                )}
                                {!!groups.trending.length && (
                                    <section className="full-search-section">
                                        <div className="full-search-section-heading">
                                            <h2>Trending now</h2>
                                        </div>
                                        <div className="full-search-trending-list">
                                            {groups.trending.map((option) => renderOption(option, optionIndex.get(option.id) ?? -1))}
                                        </div>
                                    </section>
                                )}
                                {!!groups.products.length && (
                                    <section className="full-search-section">
                                        <div className="full-search-section-heading">
                                            <h2>Products</h2>
                                        </div>
                                        <div className="full-search-product-list">
                                            {groups.products.map((option) => renderOption(option, optionIndex.get(option.id) ?? -1))}
                                        </div>
                                    </section>
                                )}
                                {!!groups.categories.length && (
                                    <section className="full-search-section">
                                        <div className="full-search-section-heading">
                                            <h2>Categories</h2>
                                        </div>
                                        <div className="full-search-category-list">
                                            {groups.categories.map((option) => renderOption(option, optionIndex.get(option.id) ?? -1))}
                                        </div>
                                    </section>
                                )}
                                {!options.length && <p className="full-search-empty">No matches for “{search}”. Press Enter to search anyway.</p>}
                            </>
                        )}
                    </div>
                </main>
                <footer className="full-search-footer">
                    <span className="full-search-sample-label">Sample data</span>
                    <span>Trending suggestions are examples; products and categories use the live catalog.</span>
                    <span className="full-search-key-hint">
                        <kbd>↑</kbd>
                        <kbd>↓</kbd> navigate <kbd>↵</kbd> select <kbd>Esc</kbd> close
                    </span>
                </footer>
            </div>
        ) : null;

    const filterButton = onFilter ? (
        <button
            type="button"
            className={['full-search-filter', filterClassName, filterActive && 'is-active'].filter(Boolean).join(' ')}
            onClick={onFilter}
            aria-label={filterLabel}
            aria-expanded={filterExpanded}
            aria-controls={filterControls}
            title={filterLabel}
        >
            <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
            >
                <line x1="21" x2="14" y1="4" y2="4" />
                <line x1="10" x2="3" y1="4" y2="4" />
                <line x1="21" x2="12" y1="12" y2="12" />
                <line x1="8" x2="3" y1="12" y2="12" />
                <line x1="21" x2="16" y1="20" y2="20" />
                <line x1="12" x2="3" y1="20" y2="20" />
                <line x1="14" x2="14" y1="2" y2="6" />
                <line x1="8" x2="8" y1="10" y2="14" />
                <line x1="16" x2="16" y1="18" y2="22" />
            </svg>
            {filterActive && <span className="full-search-filter-dot" />}
        </button>
    ) : null;

    return (
        <div className={['full-search-mount', className, appearance === 'products' && 'full-search-products'].filter(Boolean).join(' ')}>
            <div ref={shellRef} className="full-search-shell">
                <button
                    ref={triggerRef}
                    type="button"
                    className="full-search-trigger"
                    onClick={openSearch}
                    aria-haspopup="dialog"
                    aria-expanded={isOpen}
                    aria-controls="full-page-search-dialog"
                >
                    <SearchIcon size={appearance === 'products' ? 23 : 19} />
                    <span className="full-search-trigger-label">{triggerLabel}</span>
                    <kbd className="full-search-slash">/</kbd>
                </button>
                {appearance === 'products' && filterButton}
            </div>
            {appearance !== 'products' && filterButton}
            {panel && createPortal(panel, document.body)}
        </div>
    );
}
