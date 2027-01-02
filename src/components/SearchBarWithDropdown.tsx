import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Star,
  Store,
  Utensils,
  X,
} from 'lucide-react';
import { formatBdt, formatDurationEstimate } from '../lib/marketplace-logic';
import {
  DISCOVERY_TILES_BY_TAB,
  POPULAR_SEARCH_TERMS,
  SEARCH_DISCOVERY_TABS,
  getPopularSearchTermsForTab,
  loadRecentSearches,
  removeRecentSearch,
  saveRecentSearch,
  splitSearchHighlightParts,
  type InstantSearchResult,
  type SearchDiscoveryTab,
  type SearchDiscoveryTile,
} from '../lib/search-logic';
import { SearchDiscoveryIcon } from './SearchDiscoveryIcons';
import type { Lang, Restaurant, StorefrontProduct } from '../types/marketplace';

interface SearchBarWithDropdownProps {
  value: string;
  onChange: (next: string) => void;
  lang: Lang;
  placeholder: string;
  searchResult: InstantSearchResult;
  hasActiveFilters: boolean;
  onClearFilters?: () => void;
  onAddProduct: (product: StorefrontProduct) => void;
  onOpenRestaurant: (slug: string) => void;
  onViewAllResults: () => void;
  variant?: 'desktop' | 'mobile';
  testIdPrefix?: string;
  inputId?: string;
  activeFulfillmentTab?: SearchDiscoveryTab;
  onSelectDiscoveryTab?: (tab: SearchDiscoveryTab) => void;
  onSelectDiscoveryTile?: (tile: SearchDiscoveryTile, tab: SearchDiscoveryTab) => void;
  onSelectPopularChip?: (term: string, tab: SearchDiscoveryTab) => void;
}

function HighlightedText({ text, query }: { text: string; query: string }) {
  const parts = splitSearchHighlightParts(text, query);
  return (
    <>
      {parts.map((part, idx) =>
        part.matched ? (
          <mark
            key={idx}
            className="bg-[#FFF0F6] text-[#C4135E] font-extrabold rounded px-0.5"
          >
            {part.text}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part.text}</React.Fragment>
        )
      )}
    </>
  );
}

export function SearchBarWithDropdown({
  value,
  onChange,
  lang,
  placeholder,
  searchResult,
  hasActiveFilters,
  onClearFilters,
  onAddProduct,
  onOpenRestaurant,
  onViewAllResults,
  variant = 'desktop',
  testIdPrefix = 'search',
  inputId,
  activeFulfillmentTab = 'all',
  onSelectDiscoveryTab,
  onSelectDiscoveryTile,
  onSelectPopularChip,
}: SearchBarWithDropdownProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const tileScrollerRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [discoveryTab, setDiscoveryTab] = useState<SearchDiscoveryTab>(activeFulfillmentTab);
  const [canScrollTilesLeft, setCanScrollTilesLeft] = useState(false);
  const [canScrollTilesRight, setCanScrollTilesRight] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    loadRecentSearches()
  );

  useEffect(() => {
    if (!open) {
      setDiscoveryTab(activeFulfillmentTab);
    }
  }, [activeFulfillmentTab, open]);

  const updateTileScrollBounds = useCallback(() => {
    const el = tileScrollerRef.current;
    if (!el) return;
    setCanScrollTilesLeft(el.scrollLeft > 4);
    setCanScrollTilesRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    if (!open || value.trim()) return;
    const id = window.requestAnimationFrame(updateTileScrollBounds);
    return () => window.cancelAnimationFrame(id);
  }, [open, discoveryTab, value, updateTileScrollBounds]);

  useEffect(() => {
    const handleClickOutside = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        inputRef.current?.blur();
      }
    };
    document.addEventListener('pointerdown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const commitRecentSearch = (term: string) => {
    const clean = term.trim();
    if (clean.length >= 2) {
      setRecentSearches(saveRecentSearch(clean));
    }
  };

  const handleSelectChip = (term: string, fromDiscoveryPanel = false) => {
    if (fromDiscoveryPanel && onSelectPopularChip) {
      onSelectPopularChip(term, discoveryTab);
    } else {
      onChange(term);
    }
    commitRecentSearch(term);
    setOpen(true);
    inputRef.current?.focus();
  };

  const handleClear = () => {
    onChange('');
    setRecentSearches(loadRecentSearches());
    setOpen(true);
    inputRef.current?.focus();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (value.trim()) {
      commitRecentSearch(value);
      setOpen(false);
      inputRef.current?.blur();
      onViewAllResults();
    }
  };

  const handleSwitchDiscoveryTab = (tab: SearchDiscoveryTab) => {
    setDiscoveryTab(tab);
    if (tileScrollerRef.current) {
      tileScrollerRef.current.scrollLeft = 0;
    }
    onSelectDiscoveryTab?.(tab);
  };

  const handleTileClick = (tile: SearchDiscoveryTile) => {
    setOpen(false);
    inputRef.current?.blur();
    if (onSelectDiscoveryTile) {
      onSelectDiscoveryTile(tile, discoveryTab);
      return;
    }
    if (tile.query) {
      handleSelectChip(tile.query);
    }
  };

  const scrollDiscoveryTiles = (dir: -1 | 1) => {
    const el = tileScrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 240, behavior: 'smooth' });
  };

  const trimmed = value.trim();
  const discoveryTiles = DISCOVERY_TILES_BY_TAB[discoveryTab];
  const activePopularTerms = getPopularSearchTermsForTab(discoveryTab);
  const topProducts = searchResult.matchedProducts.slice(0, 6);
  const topRestaurants = searchResult.matchedRestaurants.slice(0, 4);
  const totalMatches =
    searchResult.allVisibleProductsCount + searchResult.allApprovedRestaurantsCount;

  return (
    <div ref={containerRef} className="relative w-full">
      <form onSubmit={handleSubmit} role="search" className="relative">
        <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          ref={inputRef}
          id={inputId ?? `${testIdPrefix}-input`}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          data-testid={`${testIdPrefix}-input`}
          value={value}
          onFocus={() => {
            setRecentSearches(loadRecentSearches());
            setOpen(true);
          }}
          onClick={() => {
            setRecentSearches(loadRecentSearches());
            setOpen(true);
          }}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          aria-label={lang === 'bn' ? 'খাবার ও রেস্টুরেন্ট খুঁজুন' : 'Search dishes and restaurants'}
          aria-expanded={open}
          autoComplete="off"
          className={`w-full rounded-full bg-[#F7F7F7] border border-neutral-200 focus:outline-none focus:bg-white focus:border-[#E21B70] transition-colors ${
            variant === 'mobile'
              ? 'pl-9 pr-11 py-2 text-base sm:text-sm'
              : 'pl-10 pr-16 py-1.5 text-xs'
          }`}
        />

        {value.length > 0 ? (
          <button
            type="button"
            data-testid={`${testIdPrefix}-clear-btn`}
            onPointerDown={(e) => e.preventDefault()}
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleClear}
            aria-label={lang === 'bn' ? 'সার্চ মুছে নতুন লিখুন' : 'Clear and rewrite search'}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 inline-flex items-center justify-center rounded-full text-neutral-500 hover:text-[#2E3138] hover:bg-neutral-200/70 touch-manipulation transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          variant === 'desktop' && (
            <span className="hidden xl:inline-flex items-center px-1.5 py-0.5 rounded bg-white border border-neutral-200 text-[10px] font-semibold text-neutral-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
              {lang === 'bn' ? 'খুঁজুন' : 'Enter ↵'}
            </span>
          )
        )}
      </form>

      {open && (
        <div
          data-testid={`${testIdPrefix}-dropdown`}
          className={`absolute mt-2 bg-white rounded-2xl border border-neutral-200 shadow-2xl z-50 overflow-hidden ${
            variant === 'desktop'
              ? 'right-0 left-auto w-[min(460px,calc(100vw-2rem))]'
              : 'left-0 right-0'
          }`}
        >
          {!trimmed ? (
            <div
              data-testid={`${testIdPrefix}-discovery-panel`}
              className="bg-white"
            >
              {/* 4-Tab Bar: All | Delivery | Pick-up | Shops */}
              <div
                role="tablist"
                aria-label={lang === 'bn' ? 'সার্চ বিভাগ' : 'Search discovery tabs'}
                className="grid grid-cols-4 border-b border-neutral-100 px-2 pt-1.5"
              >
                {SEARCH_DISCOVERY_TABS.map((tab) => {
                  const isActive = discoveryTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      data-testid={`${testIdPrefix}-tab-${tab.id}`}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleSwitchDiscoveryTab(tab.id)}
                      className={`relative py-2.5 px-1 text-center text-xs sm:text-[13px] transition-colors cursor-pointer whitespace-nowrap ${
                        isActive
                          ? tab.id === 'shops'
                            ? 'font-extrabold text-[#843189]'
                            : 'font-extrabold text-[#2E3138]'
                          : 'font-semibold text-neutral-500 hover:text-[#2E3138]'
                      }`}
                    >
                      <span>{lang === 'bn' ? tab.labelBn : tab.labelEn}</span>
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className={`block mx-auto mt-1.5 h-[3px] w-10 rounded-full ${
                            tab.id === 'shops' ? 'bg-[#843189]' : 'bg-[#2E3138]'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="p-3.5 sm:p-4 space-y-4">
                {/* Horizontally Scrollable 3D-style Category Icon Cards */}
                <div className="relative group/tiles">
                  <div
                    ref={tileScrollerRef}
                    onScroll={updateTileScrollBounds}
                    data-testid={`${testIdPrefix}-discovery-tiles`}
                    className="flex items-start gap-2.5 sm:gap-3 overflow-x-auto scroll-smooth snap-x pb-1 no-scrollbar"
                  >
                    {discoveryTiles.map((tile) => (
                      <button
                        key={tile.id}
                        type="button"
                        data-testid={`${testIdPrefix}-tile-${tile.id}`}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => handleTileClick(tile)}
                        className="w-[78px] sm:w-[86px] shrink-0 snap-start flex flex-col items-center gap-1.5 text-center group cursor-pointer focus:outline-none"
                      >
                        <div
                          className={`w-[72px] h-[72px] sm:w-[78px] sm:h-[78px] rounded-2xl bg-white border border-neutral-200/90 group-hover:shadow-md group-hover:-translate-y-0.5 transition-all flex items-center justify-center p-2 ${
                            discoveryTab === 'shops'
                              ? 'group-hover:border-[#843189]/60'
                              : 'group-hover:border-[#E21B70]/60'
                          }`}
                        >
                          <SearchDiscoveryIcon
                            name={tile.icon}
                            className="w-12 h-12 sm:w-14 sm:h-14 transition-transform duration-200 group-hover:scale-105"
                          />
                        </div>
                        <span
                          className={`text-[11px] sm:text-xs font-semibold text-[#2E3138] leading-tight line-clamp-2 ${
                            discoveryTab === 'shops'
                              ? 'group-hover:text-[#843189]'
                              : 'group-hover:text-[#E21B70]'
                          }`}
                        >
                          {lang === 'bn' ? tile.labelBn : tile.labelEn}
                        </span>
                      </button>
                    ))}
                  </div>

                  {canScrollTilesLeft && (
                    <button
                      type="button"
                      aria-label={lang === 'bn' ? 'আগের ক্যাটাগরি' : 'Previous categories'}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => scrollDiscoveryTiles(-1)}
                      className="hidden md:flex absolute left-0 top-[26px] z-10 w-7 h-7 rounded-full bg-white border border-neutral-200 shadow-md items-center justify-center text-[#2E3138] hover:text-[#E21B70] cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  )}
                  {canScrollTilesRight && (
                    <button
                      type="button"
                      aria-label={lang === 'bn' ? 'পরের ক্যাটাগরি' : 'Next categories'}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => scrollDiscoveryTiles(1)}
                      className="hidden md:flex absolute right-0 top-[26px] z-10 w-7 h-7 rounded-full bg-white border border-neutral-200 shadow-md items-center justify-center text-[#2E3138] hover:text-[#E21B70] cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Popular Searches */}
                <div className="space-y-2.5">
                  <p className="text-sm font-extrabold text-[#2E3138] inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#E21B70]" />
                    <span>
                      {lang === 'bn'
                        ? discoveryTab === 'shops'
                          ? 'শপের জনপ্রিয় সার্চ'
                          : 'জনপ্রিয় সার্চ'
                        : 'Popular searches'}
                    </span>
                  </p>
                  <div
                    data-testid={`${testIdPrefix}-popular-chips`}
                    className="flex flex-wrap gap-2"
                  >
                    {activePopularTerms.map((chip) => (
                      <button
                        key={`${discoveryTab}-${chip.query}`}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => handleSelectChip(chip.query, true)}
                        className="px-3.5 py-1.5 rounded-full border border-neutral-200 bg-white hover:border-[#E21B70] hover:bg-[#FFF0F6] text-xs font-bold text-[#2E3138] hover:text-[#E21B70] transition-colors cursor-pointer"
                      >
                        {lang === 'bn' ? chip.bn : chip.en}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Recent Searches */}
                {recentSearches.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-neutral-100">
                    <div className="flex items-center justify-between text-[11px] font-bold text-neutral-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-neutral-400" />
                        <span>{lang === 'bn' ? 'সাম্প্রতিক সার্চ' : 'Recent Searches'}</span>
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {recentSearches.map((term) => (
                        <div
                          key={term}
                          className="inline-flex items-center rounded-full border border-neutral-200 bg-[#F7F7F8] hover:border-[#E21B70]/50 transition-colors"
                        >
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => handleSelectChip(term)}
                            className="pl-3 pr-1.5 py-1 text-xs font-semibold text-[#2E3138] hover:text-[#E21B70] cursor-pointer"
                          >
                            {term}
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${term}`}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => setRecentSearches(removeRecentSearch(term))}
                            className="pr-2.5 py-1 text-neutral-400 hover:text-red-500 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="max-h-[60vh] sm:max-h-[70vh] overflow-y-auto divide-y divide-neutral-100">
              {/* Clear Live Status Strip */}
              <div
                data-testid={`${testIdPrefix}-status-bar`}
                className="px-3.5 py-2.5 bg-[#FAFAFA] flex flex-wrap items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-[#2E3138]">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      totalMatches > 0 ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                  <span>
                    {totalMatches > 0
                      ? lang === 'bn'
                        ? `“${trimmed}” — ${searchResult.allVisibleProductsCount}টি খাবার · ${searchResult.allApprovedRestaurantsCount}টি রেস্টুরেন্ট পাওয়া গেছে`
                        : `Found ${searchResult.allVisibleProductsCount} ${
                            searchResult.allVisibleProductsCount === 1 ? 'dish' : 'dishes'
                          } · ${searchResult.allApprovedRestaurantsCount} ${
                            searchResult.allApprovedRestaurantsCount === 1
                              ? 'restaurant'
                              : 'restaurants'
                          }`
                      : lang === 'bn'
                      ? `“${trimmed}”-এর জন্য কোনো মিল পাওয়া যায়নি`
                      : `No matches found for “${trimmed}”`}
                  </span>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    data-testid={`${testIdPrefix}-rewrite-btn`}
                    onPointerDown={(e) => e.preventDefault()}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={handleClear}
                    className="px-2 py-1 rounded-lg bg-white border border-neutral-200 hover:border-[#E21B70] text-[11px] font-bold text-[#2E3138] hover:text-[#E21B70] inline-flex items-center gap-1 touch-manipulation transition-colors"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>{lang === 'bn' ? 'নতুন লিখুন' : 'Rewrite'}</span>
                  </button>

                  {totalMatches > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        commitRecentSearch(trimmed);
                        setOpen(false);
                        inputRef.current?.blur();
                        onViewAllResults();
                      }}
                      className="text-[11px] font-bold text-[#E21B70] hover:underline inline-flex items-center gap-1"
                    >
                      <span>{lang === 'bn' ? 'নিচে সব দেখুন' : 'Jump to results'}</span>
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {/* Filter Occlusion Tip */}
              {searchResult.hiddenByFiltersCount > 0 && hasActiveFilters && onClearFilters && (
                <div className="px-3.5 py-2 bg-amber-50/90 text-[11px] text-amber-900 flex items-center justify-between gap-2">
                  <span>
                    {lang === 'bn'
                      ? `লোকেশন/কুইজিন ফিল্টারের বাইরে আরও ${searchResult.hiddenByFiltersCount}টি আইটেম পাওয়া গেছে।`
                      : `${searchResult.hiddenByFiltersCount} more match${
                          searchResult.hiddenByFiltersCount === 1 ? '' : 'es'
                        } hidden by active location or cuisine filters.`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onClearFilters();
                    }}
                    className="px-2 py-0.5 rounded bg-amber-900 text-white font-bold shrink-0 hover:bg-amber-950"
                  >
                    {lang === 'bn' ? 'সব দেখান' : 'Show All'}
                  </button>
                </div>
              )}

              {/* Dishes Matches */}
              {topProducts.length > 0 && (
                <div className="p-2 space-y-1">
                  <p className="px-2 pt-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400 inline-flex items-center gap-1">
                    <Utensils className="w-3 h-3 text-[#E21B70]" />
                    <span>
                      {lang === 'bn'
                        ? `খাবার (${searchResult.allVisibleProductsCount})`
                        : `Dishes (${searchResult.allVisibleProductsCount})`}
                    </span>
                  </p>
                  {topProducts.map((product) => {
                    const effectivePrice = product.discountPrice ?? product.price;
                    const soldOut = !product.inStock || !product.isAvailable;
                    return (
                      <div
                        key={product.id}
                        className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-[#FFF0F6]/65 transition-colors group"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            commitRecentSearch(trimmed);
                            setOpen(false);
                            onOpenRestaurant(product.restaurantSlug);
                          }}
                          className="flex-1 min-w-0 flex items-center gap-2.5 text-left"
                        >
                          <img
                            src={product.imageUrl || product.restaurantCoverUrl}
                            alt={product.name}
                            referrerPolicy="no-referrer"
                            className="w-11 h-11 rounded-lg object-cover bg-neutral-100 shrink-0 border border-neutral-100"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-[#2E3138] group-hover:text-[#E21B70] truncate">
                              <HighlightedText text={product.name} query={trimmed} />
                            </p>
                            <p className="text-[11px] text-neutral-500 truncate">
                              {product.nameBn} ·{' '}
                              <HighlightedText text={product.restaurantName} query={trimmed} />
                            </p>
                            <div className="flex items-center gap-2 mt-0.5 text-[11px] tabular-nums">
                              <span className="font-extrabold text-[#2E3138]">
                                {formatBdt(effectivePrice, lang)}
                              </span>
                              {product.discountPrice && product.discountPrice < product.price && (
                                <span className="line-through text-neutral-400">
                                  {formatBdt(product.price, lang)}
                                </span>
                              )}
                              {soldOut && (
                                <span className="px-1.5 py-0.5 rounded bg-red-50 text-red-600 text-[10px] font-bold">
                                  {lang === 'bn' ? 'স্টক শেষ' : 'Sold out'}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>

                        {!soldOut && (
                          <button
                            type="button"
                            onClick={() => {
                              commitRecentSearch(trimmed);
                              onAddProduct(product);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#E21B70] hover:bg-[#C4135E] text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0 transition-colors"
                          >
                            <Plus className="w-3 h-3" />
                            <span>{lang === 'bn' ? 'যোগ' : 'Add'}</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Restaurants Matches */}
              {topRestaurants.length > 0 && (
                <div className="p-2 space-y-1">
                  <p className="px-2 pt-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400 inline-flex items-center gap-1">
                    <Store className="w-3 h-3 text-[#E21B70]" />
                    <span>
                      {lang === 'bn'
                        ? `রেস্টুরেন্ট (${searchResult.allApprovedRestaurantsCount})`
                        : `Restaurants (${searchResult.allApprovedRestaurantsCount})`}
                    </span>
                  </p>
                  {topRestaurants.map((rest: Restaurant) => (
                    <button
                      key={rest.id}
                      type="button"
                      onClick={() => {
                        commitRecentSearch(trimmed);
                        setOpen(false);
                        onOpenRestaurant(rest.slug);
                      }}
                      className="w-full text-left flex items-center gap-2.5 p-2 rounded-xl hover:bg-[#FFF0F6]/65 transition-colors group"
                    >
                      <img
                        src={rest.logoUrl || rest.coverUrl}
                        alt={rest.name}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-lg object-cover bg-neutral-100 shrink-0 border border-neutral-100"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-[#2E3138] group-hover:text-[#E21B70] truncate">
                          <HighlightedText text={rest.name} query={trimmed} />
                        </p>
                        <p className="text-[11px] text-neutral-500 truncate">
                          {rest.cuisine} · {rest.area} ·{' '}
                          {formatDurationEstimate(rest.deliveryTimeMin, lang, 'compact')}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-amber-600 tabular-nums shrink-0">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        <span>{rest.rating}</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* Zero Results Friendly Fallback */}
              {totalMatches === 0 && (
                <div className="p-5 text-center space-y-3">
                  <p className="text-xs text-neutral-600">
                    {lang === 'bn'
                      ? 'বানান পরীক্ষা করুন অথবা নিচের জনপ্রিয় খাবারের নাম থেকে বেছে নিন:'
                      : 'Check spelling or try one of these popular searches:'}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {POPULAR_SEARCH_TERMS.slice(0, 5).map((chip) => (
                      <button
                        key={chip.query}
                        type="button"
                        onClick={() => handleSelectChip(chip.query)}
                        className="px-2.5 py-1 rounded-lg border border-neutral-200 hover:border-[#E21B70] hover:bg-[#FFF0F6] text-xs font-semibold text-[#2E3138] hover:text-[#E21B70]"
                      >
                        {lang === 'bn' ? chip.bn : chip.en}
                      </button>
                    ))}
                  </div>
                  <div className="pt-1 flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onPointerDown={(e) => e.preventDefault()}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={handleClear}
                      className="px-3 py-1.5 rounded-lg bg-[#E21B70] text-white text-xs font-bold touch-manipulation"
                    >
                      {lang === 'bn' ? 'সার্চ মুছে নতুন লিখুন' : 'Clear & Rewrite'}
                    </button>
                    {hasActiveFilters && onClearFilters && (
                      <button
                        type="button"
                        onClick={onClearFilters}
                        className="px-3 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 hover:border-[#E21B70]"
                      >
                        {lang === 'bn' ? 'সব ফিল্টার রিসেট' : 'Reset Filters'}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Footer Jump Bar */}
              {totalMatches > 0 && (
                <div className="px-3.5 py-2 bg-[#FAFAFA] flex items-center justify-between text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      commitRecentSearch(trimmed);
                      setOpen(false);
                      inputRef.current?.blur();
                      onViewAllResults();
                    }}
                    className="font-bold text-[#E21B70] hover:underline inline-flex items-center gap-1"
                  >
                    <span>
                      {lang === 'bn'
                        ? `পেজে সব ${totalMatches}টি ফলাফল দেখুন ↓`
                        : `View all ${totalMatches} results on page ↓`}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="text-neutral-400 hover:text-neutral-600 font-semibold"
                  >
                    {lang === 'bn' ? 'বন্ধ' : 'Close'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
