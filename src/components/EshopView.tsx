import { useMemo, useState } from 'react';
import { Coins, Download, Play, Search, ShoppingBag, X } from 'lucide-react';
import type { AsterArchive, AsterCategory, EshopItem } from '../types/os';
import { IMAGE_ASSETS, type ThemePalette } from '../data/defaults';
import { ESHOP_CATALOG } from '../data/eshopCatalog';
import { serializeAsterArchive } from '../utils/asterFormat';
import { ChannelIcon } from './ChannelIcon';
import { soundEngine } from '../audio/soundEngine';

interface EshopViewProps {
  theme: ThemePalette;
  coins: number;
  ownedIds: string[];
  onPurchase: (item: EshopItem) => Promise<void>;
  onLaunchArchive: (archive: AsterArchive) => void;
  onClose: () => void;
}

export function EshopView({
  theme,
  coins,
  ownedIds,
  onPurchase,
  onLaunchArchive,
  onClose,
}: EshopViewProps) {
  const [filter, setFilter] = useState<'all' | AsterCategory | 'owned'>('all');
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ESHOP_CATALOG.filter((item) => {
      if (filter === 'owned' && !ownedIds.includes(item.id)) return false;
      if (filter !== 'all' && filter !== 'owned' && item.category !== filter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.author.toLowerCase().includes(q)
      );
    });
  }, [filter, ownedIds, query]);

  const handleBuy = async (item: EshopItem) => {
    setBusyId(item.id);
    setMessage(null);
    try {
      await onPurchase(item);
      soundEngine.playPurchase();
      setMessage(`Installed "${item.title}" to your Home Menu as a sandboxed Aster app!`);
    } catch (err) {
      soundEngine.playError();
      setMessage(err instanceof Error ? err.message : 'Purchase failed.');
    } finally {
      setBusyId(null);
    }
  };

  const downloadItemAst = (item: EshopItem) => {
    soundEngine.playSelect();
    const archive = item.buildArchive();
    const blob = new Blob([serializeAsterArchive(archive)], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${item.id}.ast`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="flex min-h-screen w-full flex-col p-4 md:p-8"
      style={{ backgroundColor: theme.bg, color: theme.ink }}
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 animate-os-enter">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className="flex h-11 w-11 items-center justify-center rounded-2xl"
              style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
            >
              <ShoppingBag className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-3xl font-extrabold tracking-tight">Asterisk-eShop</h1>
              <div className="text-xs" style={{ color: theme.inkMuted }}>
                Verified Games, Apps &amp; Utilities packaged as .ast archives
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div
              className="flex items-center gap-2 rounded-2xl px-4 py-2 text-sm font-bold tabular-nums"
              style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
            >
              <Coins className="h-4 w-4" style={{ color: theme.accent }} />
              <span>{coins.toLocaleString()}</span>
              <span className="text-xs font-medium" style={{ color: theme.inkMuted }}>
                Coins
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playBack();
                onClose();
              }}
              className="flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0"
              style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
            >
              <X className="h-4 w-4" />
              Home Menu
            </button>
          </div>
        </header>

        {/* Featured Hero Banner */}
        <section className="relative overflow-hidden rounded-[30px]" style={{ border: `1px solid ${theme.surfaceBorder}` }}>
          <img
            src={IMAGE_ASSETS.eshopBanner}
            alt="Asterisk-eShop featured citrus game cards"
            referrerPolicy="no-referrer"
            className="h-56 w-full object-cover md:h-64"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-transparent" />
          <div className="absolute inset-0 flex flex-col justify-center p-7 md:p-10">
            <div className="text-xs font-semibold text-[#F4D03F]">Featured Release</div>
            <h2 className="font-display mt-1 max-w-md text-3xl font-extrabold text-white">
              Build your library with real sandboxed Asters.
            </h2>
            <p className="mt-2 max-w-md text-sm text-white/80">
              Every app and game you grab installs right onto your Home Menu and downloads cleanly as a portable .ast package.
            </p>
          </div>
        </section>

        {/* Filter Bar + Search */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-1 rounded-2xl p-1" style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}>
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'game', label: 'Games' },
                { id: 'app', label: 'Apps' },
                { id: 'utility', label: 'Utils' },
                { id: 'owned', label: `Owned (${ownedIds.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  soundEngine.playPop();
                  setFilter(tab.id);
                }}
                className="rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors"
                style={{
                  backgroundColor: filter === tab.id ? theme.activeChipBg : 'transparent',
                  color: filter === tab.id ? theme.activeChipInk : theme.inkMuted,
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: theme.inkMuted }} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search eShop..."
              aria-label="Search Asterisk-eShop"
              className="w-full rounded-2xl py-2.5 pl-10 pr-4 text-sm outline-none"
              style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
            />
          </div>
        </div>

        {message && (
          <div className="rounded-2xl px-4 py-3 text-sm font-semibold" style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.accent}` }}>
            {message}
          </div>
        )}

        {/* Store Grid */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const owned = ownedIds.includes(item.id);
            return (
              <article
                key={item.id}
                className="channel-tile flex flex-col justify-between overflow-hidden rounded-[26px]"
                style={{ backgroundColor: theme.surfaceElevated, border: `1px solid ${theme.surfaceBorder}` }}
              >
                <div>
                  <div className="relative h-32 w-full overflow-hidden" style={{ backgroundColor: item.accent }}>
                    {item.artworkUrl && (
                      <img
                        src={item.artworkUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover opacity-55"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent" />
                    <div className="absolute bottom-3 left-4 flex items-center gap-2.5 text-white">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-black/35">
                        <ChannelIcon name={item.iconName} className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="font-display text-lg font-extrabold leading-tight">{item.title}</h3>
                        <div className="text-[11px] text-white/80">
                          {item.category} · v{item.version} · ★ {item.rating}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="p-5">
                    <div className="text-xs font-medium" style={{ color: theme.inkMuted }}>
                      {item.author} · {item.sizeLabel}
                    </div>
                    <p className="mt-2 text-sm leading-relaxed" style={{ color: theme.inkMuted }}>
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 px-5 pb-5">
                  {owned ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playLaunch();
                          onLaunchArchive(item.buildArchive());
                        }}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold whitespace-nowrap"
                        style={{ backgroundColor: theme.activeChipBg, color: theme.activeChipInk }}
                      >
                        <Play className="h-3.5 w-3.5" />
                        Launch
                      </button>
                      <button
                        type="button"
                        aria-label={`Download ${item.title} .ast`}
                        onClick={() => downloadItemAst(item)}
                        className="rounded-xl p-2.5"
                        style={{ backgroundColor: theme.bg, border: `1px solid ${theme.surfaceBorder}` }}
                      >
                        <Download className="h-4 w-4" />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => handleBuy(item)}
                      className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold whitespace-nowrap disabled:opacity-60"
                      style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
                    >
                      {busyId === item.id
                        ? 'Installing...'
                        : item.price === 0
                          ? 'Get Free (.ast)'
                          : `Buy · ${item.price} Coins`}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
