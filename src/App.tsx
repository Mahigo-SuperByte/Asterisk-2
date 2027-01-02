import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Coins,
  Download,
  LayoutGrid,
  Moon,
  Play,
  Power,
  PowerOff,
  RefreshCw,
  Sun,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  AsterArchive,
  AstyAvatar,
  BrandingProfile,
  ChannelItem,
  CitrusNote,
  EshopItem,
  OsFileSourceApp,
  OsPreferences,
  StoredOsFile,
  UserRecord,
} from './types/os';
import {
  DEFAULT_ASTY,
  DEFAULT_CHANNELS,
  DEFAULT_NOTES,
  DEFAULT_PREFERENCES,
  IMAGE_ASSETS,
  THEME_PALETTES,
} from './data/defaults';
import { ESHOP_CATALOG } from './data/eshopCatalog';
import { OS_RELEASE, formatOsVersionLabel, resolveActiveOsRelease } from './data/osRelease';
import {
  ApiError,
  apiListAccounts,
  apiLogin,
  apiLogout,
  apiMe,
  apiPurchaseEshopItem,
  apiRegister,
  apiRewardGame,
  apiSyncUser,
  setAuthToken,
  type ServerAccountSummary,
} from './utils/api';
import {
  clearLastUserFromIndexedDb,
  clearOsFilesForUserFromIndexedDb,
  deleteOsFileFromIndexedDb,
  loadLastUserFromIndexedDb,
  loadOsFilesFromIndexedDb,
  loadSavedAccountsFromIndexedDb,
  saveAsterArchiveToIndexedDb,
  saveOsFileToIndexedDb,
  saveUserToIndexedDb,
} from './utils/indexedDb';
import { serializeAsterArchive } from './utils/asterFormat';
import { moveChannelToPageEnd, swapChannelSlots } from './utils/channelOrder';
import { isExternalFileDrag, parseDroppedOsFiles } from './utils/fileDrop';
import { buildStoredOsFile } from './utils/fileManagerStorage';
import { toggleDarkModePatch } from './utils/themeMode';
import { soundEngine } from './audio/soundEngine';
import { AstyAvatarSvg } from './components/AstyAvatar';
import { AstyPhotoBoothView } from './components/AstyPhotoBoothView';
import { AsteriskLogo } from './components/AsteriskLogo';
import { CustomCursor } from './components/CustomCursor';
import { ChannelIcon } from './components/ChannelIcon';
import { AuthScreen } from './components/AuthScreen';
import { AstyStudio } from './components/AstyStudio';
import { AsterStudio } from './components/AsterStudio';
import { FileManagerView } from './components/FileManagerView';
import { GamePackagerView } from './components/GamePackagerView';
import { SandboxedAsterApp } from './components/SandboxedAsterApp';
import { EshopView } from './components/EshopView';
import { CitrusRunGame } from './components/CitrusRunGame';
import { ThemesSoundView } from './components/ThemesSoundView';
import {
  ChannelManagerView,
  CitrusCalcView,
  CitrusNotesView,
  CitrusSketchView,
  ClockTimerView,
  MusicLoungeView,
  ProfileBrandingView,
} from './components/BuiltInApps';

type ScreenState =
  | { type: 'loading' }
  | { type: 'auth' }
  | { type: 'onboarding' }
  | { type: 'home' }
  | { type: 'app'; appId: string }
  | { type: 'aster'; archive: AsterArchive };

function buildGuestUser(): UserRecord {
  const now = new Date().toISOString();
  return {
    id: 'guest-local',
    username: 'citrus_guest',
    displayName: 'Guest Player',
    coins: 1500,
    highScore: 0,
    setupCompleted: true,
    createdAt: now,
    updatedAt: now,
    branding: {
      handle: '@citrus_guest',
      bio: 'Exploring Asterisk 2: Star in local guest mode. Sign in anytime to sync across sessions.',
      website: '',
      location: 'Star OS',
      role: 'Explorer',
      favoriteCitrus: 'Orange',
    },
    asty: DEFAULT_ASTY,
    preferences: DEFAULT_PREFERENCES,
    channels: DEFAULT_CHANNELS,
    ownedEshopIds: [],
    installedAsters: [],
    notes: DEFAULT_NOTES,
  };
}

function normalizeUser(raw: Partial<UserRecord>): UserRecord {
  const base = buildGuestUser();
  const rawChannels = Array.isArray(raw.channels) ? raw.channels : [];
  let nextChannels = rawChannels;
  if (
    rawChannels.length > 0 &&
    rawChannels.some((c) => c.kind === 'builtin') &&
    !rawChannels.some((c) => c.id === 'game-packager')
  ) {
    const page1Count = rawChannels.filter((c) => c.page === 1).length;
    const targetPage = page1Count < 8 ? 1 : 0;
    const targetOrder = rawChannels.filter((c) => c.page === targetPage).length;
    const packagerChannel: ChannelItem = {
      id: 'game-packager',
      title: 'Game Packager',
      subtitle: 'Build .ast & Visual Blocks',
      kind: 'builtin',
      category: 'utility',
      accent: '#FF7A1A',
      accentSecondary: '#C7DF35',
      page: targetPage,
      order: targetOrder,
      iconName: 'box',
    };
    nextChannels = [...rawChannels, packagerChannel];
  }
  return {
    ...base,
    ...raw,
    branding: { ...base.branding, ...(raw.branding || {}) },
    asty: { ...base.asty, ...(raw.asty || {}) },
    preferences: { ...base.preferences, ...(raw.preferences || {}) },
    channels: nextChannels,
    ownedEshopIds: Array.isArray(raw.ownedEshopIds) ? raw.ownedEshopIds : [],
    installedAsters: Array.isArray(raw.installedAsters) ? raw.installedAsters : [],
    notes: Array.isArray(raw.notes) ? raw.notes : [],
  };
}

export default function App() {
  const [screen, setScreen] = useState<ScreenState>({ type: 'loading' });
  const [user, setUser] = useState<UserRecord>(buildGuestUser);
  const [isGuest, setIsGuest] = useState(true);
  const [hasServerSession, setHasServerSession] = useState(false);
  const [savedServerAccounts, setSavedServerAccounts] = useState<ServerAccountSummary[]>([]);
  const [indexedAccounts, setIndexedAccounts] = useState<UserRecord[]>([]);
  const [page, setPage] = useState(0);
  const [arrangeMode, setArrangeMode] = useState(false);
  const [previewChannel, setPreviewChannel] = useState<ChannelItem | null>(null);
  const [clock, setClock] = useState(() => new Date());
  const [toast, setToast] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [dragOverPage, setDragOverPage] = useState<number | null>(null);
  const [dragFloatPos, setDragFloatPos] = useState<{
    x: number;
    y: number;
    offsetX: number;
    offsetY: number;
    width: number;
    height: number;
  } | null>(null);
  const [fileDropActive, setFileDropActive] = useState(false);
  const [osFiles, setOsFiles] = useState<StoredOsFile[]>([]);
  const [sleepMode, setSleepMode] = useState(false);
  const [shutdownState, setShutdownState] = useState(false);

  const syncTimerRef = useRef<number | null>(null);
  const bgmUnlockedRef = useRef(false);
  const suppressClickRef = useRef(false);
  const pointerDragRef = useRef<{
    channelId: string;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
    width: number;
    height: number;
    active: boolean;
    hoverChannelId: string | null;
    hoverEmpty: boolean;
    hoverPage: number | null;
  } | null>(null);

  const theme = THEME_PALETTES[user.preferences.theme] ?? THEME_PALETTES['citrus-daylight'];
  const activeRelease = useMemo(() => resolveActiveOsRelease(user.preferences), [user.preferences]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  }, []);

  // Apply theme CSS variables and dark variant class
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme.isDark);
    root.style.setProperty('--os-bg', theme.bg);
    root.style.setProperty('--os-surface', theme.surface);
    root.style.setProperty('--os-surface-elevated', theme.surfaceElevated);
    root.style.setProperty('--os-border', theme.surfaceBorder);
    root.style.setProperty('--os-ink', theme.ink);
    root.style.setProperty('--os-ink-muted', theme.inkMuted);
    root.style.setProperty('--os-accent', theme.accent);
    root.style.setProperty('--os-accent-contrast', theme.accentContrast);
    root.style.setProperty('--os-secondary', theme.secondary);
    root.style.setProperty('--os-tertiary', theme.tertiary);
    root.style.setProperty('--os-dock', theme.dockBg);
  }, [theme]);

  // Sync audio preferences
  useEffect(() => {
    soundEngine.setPreferences({
      musicEnabled: user.preferences.musicEnabled,
      musicVolume: user.preferences.musicVolume,
      sfxEnabled: user.preferences.sfxEnabled,
      sfxVolume: user.preferences.sfxVolume,
      musicTrack: user.preferences.musicTrack,
    });
  }, [user.preferences]);

  // Unlock audio & start BGM on first interaction
  useEffect(() => {
    const onFirstGesture = () => {
      if (bgmUnlockedRef.current) return;
      bgmUnlockedRef.current = true;
      soundEngine.unlock();
      if (user.preferences.musicEnabled && screen.type !== 'loading') {
        soundEngine.startBgm();
      }
    };
    window.addEventListener('pointerdown', onFirstGesture, { once: true, passive: true });
    return () => window.removeEventListener('pointerdown', onFirstGesture);
  }, [user.preferences.musicEnabled, screen.type]);

  // Live clock
  useEffect(() => {
    const id = window.setInterval(() => setClock(new Date()), 15000);
    return () => window.clearInterval(id);
  }, []);

  // Reset global file-drop overlay on dragend/blur/drop outside handlers
  useEffect(() => {
    const clearDrop = () => setFileDropActive(false);
    window.addEventListener('dragend', clearDrop);
    window.addEventListener('blur', clearDrop);
    return () => {
      window.removeEventListener('dragend', clearDrop);
      window.removeEventListener('blur', clearDrop);
    };
  }, []);

  // Boot session restoration (Server + IndexedDB + ?autostart=1)
  useEffect(() => {
    let active = true;
    const boot = async () => {
      const autostart = new URLSearchParams(window.location.search).get('autostart') === '1';

      const [serverList, idbList, serverMe, idbLast] = await Promise.all([
        apiListAccounts().catch(() => []),
        loadSavedAccountsFromIndexedDb().catch(() => []),
        apiMe().catch(() => null),
        loadLastUserFromIndexedDb().catch(() => null),
      ]);

      if (!active) return;
      setSavedServerAccounts(serverList);
      setIndexedAccounts(idbList);

      if (serverMe) {
        const normalized = normalizeUser(serverMe);
        setUser(normalized);
        setIsGuest(false);
        setHasServerSession(true);
        await saveUserToIndexedDb(normalized);
        setScreen(normalized.setupCompleted ? { type: 'home' } : { type: 'onboarding' });
        return;
      }

      if (autostart) {
        const guest = idbLast ? normalizeUser(idbLast) : buildGuestUser();
        setUser(guest);
        setIsGuest(guest.id === 'guest-local');
        setHasServerSession(false);
        setScreen({ type: 'home' });
        return;
      }

      if (idbLast && idbLast.id !== 'guest-local') {
        const normalized = normalizeUser(idbLast);
        setUser(normalized);
        setIsGuest(false);
        setHasServerSession(false);
        setScreen(normalized.setupCompleted ? { type: 'home' } : { type: 'onboarding' });
        return;
      }

      setHasServerSession(false);
      setScreen({ type: 'auth' });
    };
    void boot();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    void loadOsFilesFromIndexedDb(user.id).then((loaded) => {
      if (active) setOsFiles(loaded);
    });
    return () => {
      active = false;
    };
  }, [user.id]);

  const handleSaveOsFile = useCallback(
    (input: {
      name: string;
      dataUrl: string;
      sourceApp: OsFileSourceApp;
      sourceTitle: string;
    }) => {
      const created = buildStoredOsFile({
        userId: user.id,
        name: input.name,
        sourceApp: input.sourceApp,
        sourceTitle: input.sourceTitle,
        dataUrl: input.dataUrl,
      });
      if (!created) return;
      setOsFiles((prev) => [created, ...prev].slice(0, 60));
      void saveOsFileToIndexedDb(created);
    },
    [user.id],
  );

  const handleRenameOsFile = useCallback((fileId: string, nextName: string) => {
    setOsFiles((prev) =>
      prev.map((f) => {
        if (f.id !== fileId) return f;
        const rebuilt = buildStoredOsFile({
          ...f,
          name: nextName,
        });
        if (!rebuilt) return f;
        void saveOsFileToIndexedDb(rebuilt);
        return rebuilt;
      }),
    );
  }, []);

  const handleDeleteOsFile = useCallback((fileId: string) => {
    setOsFiles((prev) => prev.filter((f) => f.id !== fileId));
    void deleteOsFileFromIndexedDb(fileId);
  }, []);

  const handleClearOsFiles = useCallback(() => {
    setOsFiles([]);
    void clearOsFilesForUserFromIndexedDb(user.id);
  }, [user.id]);

  const persistUser = useCallback(
    (next: UserRecord, immediateServer = false) => {
      setUser(next);
      void saveUserToIndexedDb(next);
      if (!hasServerSession || isGuest || next.id === 'guest-local') return;

      const push = () => {
        void apiSyncUser({
          displayName: next.displayName,
          setupCompleted: next.setupCompleted,
          branding: next.branding,
          asty: next.asty,
          preferences: next.preferences,
          channels: next.channels,
          installedAsters: next.installedAsters,
          notes: next.notes,
        }).catch((err) => {
          if (err instanceof ApiError && err.status === 401) {
            setHasServerSession(false);
            setAuthToken(null);
          }
        });
      };

      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
      }
      if (immediateServer) {
        push();
      } else {
        syncTimerRef.current = window.setTimeout(push, 450);
      }
    },
    [hasServerSession, isGuest],
  );

  // Auth handlers
  const handleRegister = async (username: string, displayName: string, password: string) => {
    const res = await apiRegister({
      username,
      displayName,
      password,
      defaults: {
        branding: {
          handle: `@${username.trim().toLowerCase()}`,
          bio: 'Creator on Asterisk 2: Star.',
          website: '',
          location: 'Star OS',
          role: 'Creator',
          favoriteCitrus: 'Orange',
        },
        asty: DEFAULT_ASTY,
        preferences: DEFAULT_PREFERENCES,
        channels: [],
        notes: [],
      },
    });
    const normalized = normalizeUser(res.user);
    setUser(normalized);
    setIsGuest(false);
    setHasServerSession(true);
    await saveUserToIndexedDb(normalized);
    // Launch Asty Setup right after account creation!
    setScreen({ type: 'onboarding' });
  };

  const handleLogin = async (username: string, password: string) => {
    const res = await apiLogin({ username, password });
    const normalized = normalizeUser(res.user);
    setUser(normalized);
    setIsGuest(false);
    setHasServerSession(true);
    await saveUserToIndexedDb(normalized);
    setScreen(normalized.setupCompleted ? { type: 'home' } : { type: 'onboarding' });
  };

  const handleResumeOffline = (acc: UserRecord) => {
    const normalized = normalizeUser(acc);
    setUser(normalized);
    setIsGuest(normalized.id === 'guest-local');
    setHasServerSession(false);
    setScreen(normalized.setupCompleted ? { type: 'home' } : { type: 'onboarding' });
  };

  const handleEnterGuest = () => {
    const guest = buildGuestUser();
    setUser(guest);
    setIsGuest(true);
    setHasServerSession(false);
    setScreen({ type: 'home' });
  };

  const handleSignOut = async () => {
    soundEngine.playBack();
    await apiLogout();
    await clearLastUserFromIndexedDb();
    const [serverList, idbList] = await Promise.all([
      apiListAccounts().catch(() => []),
      loadSavedAccountsFromIndexedDb().catch(() => []),
    ]);
    setSavedServerAccounts(serverList);
    setIndexedAccounts(idbList);
    setIsGuest(true);
    setHasServerSession(false);
    setPreviewChannel(null);
    setScreen({ type: 'auth' });
  };

  // Channel helpers
  const sortedPageChannels = useMemo(() => {
    return user.channels
      .filter((c) => c.page === page)
      .sort((a, b) => a.order - b.order);
  }, [user.channels, page]);

  const totalPages = Math.max(2, ...user.channels.map((c) => c.page + 1));

  const launchChannel = (ch: ChannelItem) => {
    setPreviewChannel(null);
    soundEngine.playLaunch();
    if (ch.kind === 'aster' && ch.asterId) {
      const archive = user.installedAsters.find((a) => a.metadata.id === ch.asterId);
      if (archive) {
        if (archive.source === 'eshop') {
          const catalogItem = ESHOP_CATALOG.find((item) => item.id === ch.asterId);
          if (catalogItem && catalogItem.version !== archive.metadata.version) {
            const refreshed = catalogItem.buildArchive();
            persistUser({
              ...user,
              installedAsters: user.installedAsters.map((a) =>
                a.metadata.id === ch.asterId ? refreshed : a,
              ),
              updatedAt: new Date().toISOString(),
            });
            setScreen({ type: 'aster', archive: refreshed });
            return;
          }
        }
        setScreen({ type: 'aster', archive });
        return;
      }
      showToast('Aster archive missing. Re-install it from Aster Studio or eShop.');
      return;
    }
    setScreen({ type: 'app', appId: ch.id });
  };

  const installAsterArchive = (archive: AsterArchive) => {
    const nextAsters = [
      ...user.installedAsters.filter((a) => a.metadata.id !== archive.metadata.id),
      archive,
    ];
    void saveAsterArchiveToIndexedDb(user.id, archive);

    const existingCh = user.channels.find((c) => c.asterId === archive.metadata.id);
    let nextChannels = user.channels;
    if (!existingCh) {
      const page0Count = user.channels.filter((c) => c.page === 0).length;
      const targetPage = page0Count < 8 ? 0 : 1;
      const newChannel: ChannelItem = {
        id: `aster-${archive.metadata.id}`,
        title: archive.metadata.title,
        subtitle: `${archive.metadata.category} · .ast`,
        kind: 'aster',
        category: archive.metadata.category,
        accent: archive.metadata.accent,
        accentSecondary: '#141619',
        page: targetPage,
        order: user.channels.filter((c) => c.page === targetPage).length,
        asterId: archive.metadata.id,
        iconName: archive.metadata.icon || 'package',
      };
      nextChannels = [...user.channels, newChannel];
    }

    persistUser({
      ...user,
      installedAsters: nextAsters,
      channels: nextChannels,
      updatedAt: new Date().toISOString(),
    });
    showToast(`Installed "${archive.metadata.title}" onto Home Menu.`);
  };

  const applyDroppedOsFiles = async (fileList: FileList | File[]) => {
    const result = await parseDroppedOsFiles(fileList);
    if (result.astyAvatars.length === 0 && result.asterArchives.length === 0) {
      if (result.errors.length > 0) {
        soundEngine.playError();
        showToast(result.errors[0]);
      }
      return;
    }

    let nextAsty = user.asty;
    const notices: string[] = [];

    if (result.astyAvatars.length > 0) {
      nextAsty = result.astyAvatars[result.astyAvatars.length - 1];
      notices.push(`Applied Asty "${nextAsty.name || 'Asty'}"`);
    }

    let nextAsters = [...user.installedAsters];
    let nextChannels = [...user.channels];
    let targetNavPage: number | null = null;

    for (const archive of result.asterArchives) {
      nextAsters = [
        ...nextAsters.filter((a) => a.metadata.id !== archive.metadata.id),
        archive,
      ];
      void saveAsterArchiveToIndexedDb(user.id, archive);

      const existingCh = nextChannels.find((c) => c.asterId === archive.metadata.id);
      if (!existingCh) {
        const page0Count = nextChannels.filter((c) => c.page === 0).length;
        const targetPage = page0Count < 8 ? 0 : 1;
        targetNavPage = targetPage;
        const newChannel: ChannelItem = {
          id: `aster-${archive.metadata.id}`,
          title: archive.metadata.title,
          subtitle: `${archive.metadata.category} · .ast`,
          kind: 'aster',
          category: archive.metadata.category,
          accent: archive.metadata.accent,
          accentSecondary: '#141619',
          page: targetPage,
          order: nextChannels.filter((c) => c.page === targetPage).length,
          asterId: archive.metadata.id,
          iconName: archive.metadata.icon || 'package',
        };
        nextChannels = [...nextChannels, newChannel];
      }
      notices.push(`Installed "${archive.metadata.title}"`);
    }

    soundEngine.playInstall();
    persistUser({
      ...user,
      asty: nextAsty,
      installedAsters: nextAsters,
      channels: nextChannels,
      updatedAt: new Date().toISOString(),
    });
    if (targetNavPage !== null && screen.type === 'home') {
      setPage(targetNavPage);
    }
    showToast(notices.join(' · '));
  };

  const uninstallAster = (asterId: string) => {
    const nextAsters = user.installedAsters.filter((a) => a.metadata.id !== asterId);
    const nextChannels = user.channels.filter((c) => c.asterId !== asterId);
    persistUser({
      ...user,
      installedAsters: nextAsters,
      channels: nextChannels,
      updatedAt: new Date().toISOString(),
    });
    setPreviewChannel(null);
    showToast('Removed Aster channel.');
  };

  const deleteChannel = (channelId: string) => {
    const target = user.channels.find((c) => c.id === channelId);
    if (!target) return;
    soundEngine.playBack();
    const nextChannels = user.channels.filter((c) => c.id !== channelId);
    const nextAsters = target.asterId
      ? user.installedAsters.filter((a) => a.metadata.id !== target.asterId)
      : user.installedAsters;
    persistUser({
      ...user,
      channels: nextChannels,
      installedAsters: nextAsters,
      updatedAt: new Date().toISOString(),
    });
    if (nextChannels.length === 0) setPage(0);
    setPreviewChannel(null);
    showToast(`Deleted "${target.title}".`);
  };

  const handlePurchaseEshop = async (item: EshopItem) => {
    const archive = item.buildArchive();
    const page0Count = user.channels.filter((c) => c.page === 0).length;
    const targetPage = page0Count < 8 ? 0 : 1;
    const channel: ChannelItem = {
      id: `aster-${archive.metadata.id}`,
      title: archive.metadata.title,
      subtitle: `${archive.metadata.category} · .ast`,
      kind: 'aster',
      category: archive.metadata.category,
      accent: item.accent,
      accentSecondary: item.accentSecondary,
      page: targetPage,
      order: user.channels.filter((c) => c.page === targetPage).length,
      asterId: archive.metadata.id,
      artworkUrl: item.artworkUrl,
      iconName: item.iconName,
    };

    if (hasServerSession && !isGuest && user.id !== 'guest-local') {
      try {
        const updated = await apiPurchaseEshopItem({ itemId: item.id, archive, channel });
        const normalized = normalizeUser(updated);
        setUser(normalized);
        void saveUserToIndexedDb(normalized);
        void saveAsterArchiveToIndexedDb(normalized.id, archive);
        return;
      } catch (err) {
        if (!(err instanceof ApiError) || err.status !== 401) {
          throw err;
        }
        setHasServerSession(false);
        setAuthToken(null);
      }
    }

    if (!user.ownedEshopIds.includes(item.id)) {
      if (user.coins < item.price) {
        throw new Error('Not enough Citrus Coins. Play Citrus Run to earn more!');
      }
    }

    const nextUser: UserRecord = {
      ...user,
      coins: user.ownedEshopIds.includes(item.id) ? user.coins : user.coins - item.price,
      ownedEshopIds: user.ownedEshopIds.includes(item.id)
        ? user.ownedEshopIds
        : [...user.ownedEshopIds, item.id],
      installedAsters: [
        ...user.installedAsters.filter((a) => a.metadata.id !== archive.metadata.id),
        archive,
      ],
      channels: user.channels.some((c) => c.id === channel.id)
        ? user.channels
        : [...user.channels, channel],
      updatedAt: new Date().toISOString(),
    };
    persistUser(nextUser);
  };

  const handleBankGameReward = (coinsEarned: number, score: number) => {
    if (hasServerSession && !isGuest && user.id !== 'guest-local') {
      void apiRewardGame({ coinsEarned, score })
        .then((res) => {
          const normalized = normalizeUser(res.user);
          setUser(normalized);
          void saveUserToIndexedDb(normalized);
        })
        .catch((err) => {
          if (err instanceof ApiError && err.status === 401) {
            setHasServerSession(false);
            setAuthToken(null);
            const nextUser: UserRecord = {
              ...user,
              coins: user.coins + coinsEarned,
              highScore: Math.max(user.highScore, score),
              updatedAt: new Date().toISOString(),
            };
            setUser(nextUser);
            void saveUserToIndexedDb(nextUser);
          }
        });
    } else {
      persistUser({
        ...user,
        coins: user.coins + coinsEarned,
        highScore: Math.max(user.highScore, score),
      });
    }
  };

  const moveChannelOrder = (channelId: string, delta: -1 | 1) => {
    soundEngine.playPop();
    const list = [...user.channels]
      .filter((c) => c.page === page)
      .sort((a, b) => a.order - b.order);
    const idx = list.findIndex((c) => c.id === channelId);
    const targetIdx = idx + delta;
    if (idx === -1 || targetIdx < 0 || targetIdx >= list.length) return;
    [list[idx], list[targetIdx]] = [list[targetIdx], list[idx]];
    const updatedMap = new Map(list.map((c, i) => [c.id, i]));
    const nextChannels = user.channels.map((c) =>
      updatedMap.has(c.id) ? { ...c, order: updatedMap.get(c.id)! } : c,
    );
    persistUser({ ...user, channels: nextChannels });
  };

  const moveChannelToPage = useCallback(
    (channelId: string, targetPage: number) => {
      const nextChannels = moveChannelToPageEnd(user.channels, channelId, targetPage);
      persistUser({
        ...user,
        channels: nextChannels,
        updatedAt: new Date().toISOString(),
      });
      if (targetPage !== page) {
        showToast(`Moved channel to Page ${targetPage + 1}.`);
      }
    },
    [page, persistUser, showToast, user],
  );

  const swapChannelDrop = useCallback(
    (sourceId: string, targetId?: string) => {
      if (!sourceId) return;
      const nextChannels = targetId
        ? swapChannelSlots(user.channels, sourceId, targetId)
        : moveChannelToPageEnd(user.channels, sourceId, page);
      soundEngine.playPop();
      persistUser({
        ...user,
        channels: nextChannels,
        updatedAt: new Date().toISOString(),
      });
    },
    [page, persistUser, user],
  );

  const dragHandlersRef = useRef({ swapChannelDrop, moveChannelToPage, page });
  dragHandlersRef.current = { swapChannelDrop, moveChannelToPage, page };

  // Pointer-event channel dragging (keeps CustomCursor active with zero system drag cursor)
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const drag = pointerDragRef.current;
      if (!drag) return;

      const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
      if (!drag.active) {
        if (dist < 7) return;
        drag.active = true;
        suppressClickRef.current = true;
        soundEngine.playPop();
        setDraggingId(drag.channelId);
      }

      setDragFloatPos({
        x: e.clientX,
        y: e.clientY,
        offsetX: drag.offsetX,
        offsetY: drag.offsetY,
        width: drag.width,
        height: drag.height,
      });

      const els = document.elementsFromPoint(e.clientX, e.clientY);
      let hoverCh: string | null = null;
      let hoverEmptyKey: string | null = null;
      let hoverPg: number | null = null;

      for (const el of els) {
        const chAttr = el.getAttribute('data-drop-channel');
        if (chAttr && !hoverCh) hoverCh = chAttr;
        const emptyAttr = el.getAttribute('data-drop-empty');
        if (emptyAttr && !hoverEmptyKey) hoverEmptyKey = emptyAttr;
        const pageAttr = el.getAttribute('data-drop-page');
        if (pageAttr !== null && hoverPg === null) {
          hoverPg = Number(pageAttr);
        }
      }

      drag.hoverChannelId = hoverCh;
      drag.hoverEmpty = Boolean(hoverEmptyKey);
      drag.hoverPage = hoverPg;
      setDragOverId(hoverCh || hoverEmptyKey);
      setDragOverPage(hoverPg);
    };

    const finishDrag = () => {
      const drag = pointerDragRef.current;
      if (!drag) return;
      pointerDragRef.current = null;

      if (drag.active) {
        const { swapChannelDrop: swapFn, moveChannelToPage: moveFn, page: curPage } =
          dragHandlersRef.current;
        if (drag.hoverChannelId && drag.hoverChannelId !== drag.channelId) {
          swapFn(drag.channelId, drag.hoverChannelId);
        } else if (drag.hoverPage !== null && drag.hoverPage !== curPage) {
          moveFn(drag.channelId, drag.hoverPage);
        } else if (drag.hoverEmpty) {
          swapFn(drag.channelId);
        }
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 90);
      }

      setDraggingId(null);
      setDragOverId(null);
      setDragOverPage(null);
      setDragFloatPos(null);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
    };
  }, []);

  const updatePreferences = (patch: Partial<OsPreferences>) => {
    persistUser({
      ...user,
      preferences: { ...user.preferences, ...patch },
    });
  };

  const handleToggleDarkMode = () => {
    soundEngine.playPop();
    updatePreferences(toggleDarkModePatch(user.preferences));
  };

  const handleSaveAstyAndBrand = (data: {
    asty: AstyAvatar;
    displayName: string;
    branding: BrandingProfile;
    completeSetup?: boolean;
  }) => {
    const next: UserRecord = {
      ...user,
      asty: data.asty,
      displayName: data.displayName || user.displayName,
      branding: data.branding,
      setupCompleted: data.completeSetup ? true : user.setupCompleted,
      updatedAt: new Date().toISOString(),
    };
    persistUser(next, true);
    showToast('Saved your Asty & branding profile!');
    setScreen({ type: 'home' });
  };

  const handleExportWorkspace = () => {
    soundEngine.playSelect();
    const blob = new Blob([JSON.stringify(user, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `asterisk2-${user.username}-backup.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported workspace backup JSON.');
  };

  const handleDownloadAster = (archive: AsterArchive) => {
    soundEngine.playSelect();
    const blob = new Blob([serializeAsterArchive(archive)], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${archive.metadata.id}.ast`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const canAcceptGlobalDrop =
    screen.type !== 'loading' && screen.type !== 'auth' && screen.type !== 'aster';

  return (
    <div
      className="min-h-screen w-full"
      onDragOver={(e) => {
        if (!canAcceptGlobalDrop || !isExternalFileDrag(e.dataTransfer)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        if (!fileDropActive) setFileDropActive(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setFileDropActive(false);
        }
      }}
      onDrop={(e) => {
        if (!canAcceptGlobalDrop || !isExternalFileDrag(e.dataTransfer)) return;
        e.preventDefault();
        setFileDropActive(false);
        if (e.dataTransfer.files?.length) {
          void applyDroppedOsFiles(e.dataTransfer.files);
        }
      }}
    >
      <CustomCursor
        enabled={user.preferences.customCursor}
        style={user.preferences.cursorStyle}
        scale={user.preferences.cursorScale}
        accent={theme.accent}
        secondary={theme.secondary}
      />

      {screen.type === 'loading' && (
        <div
          className="flex min-h-screen w-full flex-col items-center justify-center gap-4"
          style={{ backgroundColor: theme.bg, color: theme.ink }}
        >
          <AstyAvatarSvg asty={DEFAULT_ASTY} size={96} animated />
          <div className="flex flex-col items-center gap-1">
            <AsteriskLogo size="lg" badgeColor={theme.accent} textColor={theme.ink} />
            <div className="text-xs font-semibold tracking-wider uppercase" style={{ color: theme.inkMuted }}>
              {activeRelease.codename} · <span className="normal-case">{formatOsVersionLabel(activeRelease.version)}</span>
            </div>
          </div>
        </div>
      )}

      {screen.type === 'auth' && (
        <AuthScreen
          theme={theme}
          savedAccounts={savedServerAccounts}
          indexedAccounts={indexedAccounts}
          onRegister={handleRegister}
          onLogin={handleLogin}
          onResumeOffline={handleResumeOffline}
          onEnterGuest={handleEnterGuest}
          onToggleDarkMode={handleToggleDarkMode}
        />
      )}

      {screen.type === 'onboarding' && (
        <AstyStudio
          theme={theme}
          initialAsty={user.asty}
          initialDisplayName={user.displayName}
          initialBranding={user.branding}
          isOnboarding
          isGuest={isGuest}
          onSave={handleSaveAstyAndBrand}
        />
      )}

      {screen.type === 'aster' && (
        <SandboxedAsterApp
          archive={screen.archive}
          theme={theme}
          asty={user.asty}
          customCursor={user.preferences.customCursor}
          onNotify={showToast}
          onSaveFile={(payload) =>
            handleSaveOsFile({
              name: payload.name,
              dataUrl: payload.dataUrl,
              sourceApp:
                screen.archive.metadata.id === 'asty-photo-booth' ? 'asty-photo-booth' : 'aster-app',
              sourceTitle: screen.archive.metadata.title,
            })
          }
          onClose={() => setScreen({ type: 'home' })}
        />
      )}

      {screen.type === 'app' && screen.appId === 'esty-studio' && (
        <AstyStudio
          theme={theme}
          initialAsty={user.asty}
          initialDisplayName={user.displayName}
          initialBranding={user.branding}
          isGuest={isGuest}
          onSave={handleSaveAstyAndBrand}
          onSaveFile={(payload) =>
            handleSaveOsFile({
              name: payload.name,
              dataUrl: payload.dataUrl,
              sourceApp: 'asty-studio',
              sourceTitle: 'Asty Studio',
            })
          }
          onClose={() => setScreen({ type: 'home' })}
        />
      )}

      {screen.type === 'app' && screen.appId === 'eshop' && (
        <EshopView
          theme={theme}
          coins={user.coins}
          ownedIds={user.ownedEshopIds}
          onPurchase={handlePurchaseEshop}
          onLaunchArchive={(archive) => setScreen({ type: 'aster', archive })}
          onClose={() => setScreen({ type: 'home' })}
        />
      )}

      {screen.type === 'app' && screen.appId === 'citrus-run' && (
        <CitrusRunGame
          theme={theme}
          profileAsty={user.asty}
          bestScore={user.highScore}
          sfxEnabled={user.preferences.sfxEnabled}
          onToggleSfx={() => updatePreferences({ sfxEnabled: !user.preferences.sfxEnabled })}
          onBankReward={handleBankGameReward}
          onExit={() => setScreen({ type: 'home' })}
        />
      )}

      {screen.type === 'app' && screen.appId === 'aster-importer' && (
        <AsterStudio
          theme={theme}
          installedAsters={user.installedAsters}
          onInstallAster={installAsterArchive}
          onUninstallAster={uninstallAster}
          onLaunchAster={(archive) => setScreen({ type: 'aster', archive })}
          onClose={() => setScreen({ type: 'home' })}
        />
      )}

      {screen.type === 'app' && screen.appId === 'themes-sound' && (
        <ThemesSoundView
          theme={theme}
          preferences={user.preferences}
          onChange={updatePreferences}
          onClose={() => setScreen({ type: 'home' })}
        />
      )}

      {screen.type === 'app' && screen.appId === 'profile' && (
        <ProfileBrandingView
          theme={theme}
          user={user}
          isGuest={isGuest}
          onOpenStudio={() => setScreen({ type: 'app', appId: 'esty-studio' })}
          onSignOut={handleSignOut}
          onClose={() => setScreen({ type: 'home' })}
        />
      )}

      {screen.type === 'app' && screen.appId === 'music-lounge' && (
        <MusicLoungeView
          theme={theme}
          preferences={user.preferences}
          onChange={updatePreferences}
          onClose={() => setScreen({ type: 'home' })}
        />
      )}

      {screen.type === 'app' && screen.appId === 'sketch' && (
        <CitrusSketchView
          theme={theme}
          asty={user.asty}
          onSaveFile={(payload) =>
            handleSaveOsFile({
              name: payload.name,
              dataUrl: payload.dataUrl,
              sourceApp: 'citrus-sketch',
              sourceTitle: 'Citrus Sketch',
            })
          }
          onClose={() => setScreen({ type: 'home' })}
        />
      )}

      {screen.type === 'app' && screen.appId === 'photo-booth' && (
        <AstyPhotoBoothView
          theme={theme}
          asty={user.asty}
          userId={user.id}
          onSaveFile={(payload) =>
            handleSaveOsFile({
              name: payload.name,
              dataUrl: payload.dataUrl,
              sourceApp: 'asty-photo-booth',
              sourceTitle: 'Asty Photo Booth',
            })
          }
          onClose={() => setScreen({ type: 'home' })}
        />
      )}

      {screen.type === 'app' && screen.appId === 'file-manager' && (
        <FileManagerView
          theme={theme}
          userId={user.id}
          files={osFiles}
          onSaveFile={(file) => {
            setOsFiles((prev) => [file, ...prev].slice(0, 60));
            void saveOsFileToIndexedDb(file);
          }}
          onRenameFile={handleRenameOsFile}
          onDeleteFile={handleDeleteOsFile}
          onClearAll={handleClearOsFiles}
          onOpenApp={(appId) => setScreen({ type: 'app', appId })}
          onClose={() => setScreen({ type: 'home' })}
        />
      )}

      {screen.type === 'app' && screen.appId === 'notes' && (
        <CitrusNotesView
          theme={theme}
          notes={user.notes}
          onSaveNotes={(notes: CitrusNote[]) => persistUser({ ...user, notes })}
          onClose={() => setScreen({ type: 'home' })}
        />
      )}

      {screen.type === 'app' && screen.appId === 'calculator' && (
        <CitrusCalcView theme={theme} onClose={() => setScreen({ type: 'home' })} />
      )}

      {screen.type === 'app' && screen.appId === 'clock-timer' && (
        <ClockTimerView theme={theme} onClose={() => setScreen({ type: 'home' })} />
      )}

      {screen.type === 'app' && screen.appId === 'game-packager' && (
        <GamePackagerView
          theme={theme}
          asty={user.asty}
          customCursor={user.preferences.customCursor}
          onInstallArchive={(archive) => installAsterArchive(archive)}
          onLaunchArchive={(archive) => {
            installAsterArchive(archive);
            setScreen({ type: 'aster', archive });
          }}
          onNotify={showToast}
          onClose={() => setScreen({ type: 'home' })}
        />
      )}

      {screen.type === 'app' && screen.appId === 'settings' && (
        <ChannelManagerView
          theme={theme}
          channels={user.channels}
          preferences={user.preferences}
          onMovePage={moveChannelToPage}
          onDeleteChannel={deleteChannel}
          onUpdateOsRelease={(version, codename) => {
            updatePreferences({
              osBaseVersion: OS_RELEASE.version,
              osVersion: version,
              osCodename: codename,
            });
            showToast(`Updated OS to ${formatOsVersionLabel(version)} (${codename}).`);
          }}
          onResetOsRelease={() => {
            updatePreferences({
              osBaseVersion: undefined,
              osVersion: undefined,
              osCodename: undefined,
            });
            showToast(`Restored build release ${formatOsVersionLabel(OS_RELEASE.version)} (${OS_RELEASE.codename}).`);
          }}
          onResetChannels={() => {
            soundEngine.playSelect();
            persistUser({ ...user, channels: DEFAULT_CHANNELS });
            showToast('Restored default channels.');
          }}
          onExportWorkspace={handleExportWorkspace}
          onClose={() => setScreen({ type: 'home' })}
        />
      )}

      {/* Main Wii + Switch Home Menu */}
      {screen.type === 'home' && (
        <div
          className="relative flex min-h-screen w-full flex-col justify-between overflow-hidden"
          style={{ backgroundColor: theme.bg, color: theme.ink }}
        >
          <img
            src={IMAGE_ASSETS.wallpaper}
            alt=""
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-85"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{ background: theme.wallpaperOverlay }}
          />

          {/* Clean 3-zone Liquid Glass Top Bar */}
          <header className="relative z-10 px-4 pt-4 pb-2 md:px-8">
            <div className={`${theme.isDark ? 'liquid-glass-dark' : 'liquid-glass'} mx-auto flex max-w-[1220px] items-center justify-between gap-2 rounded-[26px] px-3.5 py-3 sm:gap-6 sm:px-5`}>
            <button
              type="button"
              onClick={() => setPage(0)}
              aria-label={`Asterisk 2: ${activeRelease.codename} ${formatOsVersionLabel(activeRelease.version)} Home`}
              className="flex items-center gap-2 whitespace-nowrap shrink-0 transition-transform hover:scale-[1.02] sm:gap-3"
            >
              <AsteriskLogo size="md" badgeColor={theme.accent} textColor={theme.ink} />
              <span
                className="h-4 w-px sm:h-5"
                style={{ backgroundColor: theme.surfaceBorder }}
                aria-hidden="true"
              />
              <span
                className="text-[10px] font-extrabold uppercase tracking-[0.08em] sm:text-[11px] sm:tracking-[0.14em]"
                style={{ color: theme.inkMuted }}
              >
                <span className="hidden sm:inline">Codename: </span>
                {activeRelease.codename}
                <span className="mx-1 opacity-55 sm:mx-1.5">·</span>
                <span className="tabular-nums normal-case">{formatOsVersionLabel(activeRelease.version)}</span>
              </span>
            </button>

            <nav className="hidden items-center gap-6 text-sm font-semibold md:flex" aria-label="Primary OS navigation">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPop();
                  setPage(0);
                }}
                className="whitespace-nowrap shrink-0 hover:underline"
                style={{ color: theme.ink }}
              >
                Channels
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSelect();
                  setScreen({ type: 'app', appId: 'eshop' });
                }}
                className="whitespace-nowrap shrink-0 hover:underline"
                style={{ color: theme.inkMuted }}
              >
                eShop
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSelect();
                  setScreen({ type: 'app', appId: 'esty-studio' });
                }}
                className="whitespace-nowrap shrink-0 hover:underline"
                style={{ color: theme.inkMuted }}
              >
                Asty Studio
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSelect();
                  setScreen({ type: 'app', appId: 'aster-importer' });
                }}
                className="whitespace-nowrap shrink-0 hover:underline"
                style={{ color: theme.inkMuted }}
              >
                Aster Studio
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSelect();
                  setScreen({ type: 'app', appId: 'themes-sound' });
                }}
                className="whitespace-nowrap shrink-0 hover:underline"
                style={{ color: theme.inkMuted }}
              >
                Themes
              </button>
            </nav>

            <button
              type="button"
              onClick={() => {
                soundEngine.playSelect();
                setScreen({ type: 'app', appId: 'eshop' });
              }}
              aria-label={`Open Asterisk-eShop, ${user.coins} Citrus Coins`}
              className="btn-3d btn-3d-dark flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold tabular-nums whitespace-nowrap shrink-0"
            >
              <Coins className="h-4 w-4" />
              {user.coins.toLocaleString()}
            </button>
            </div>
          </header>

          {/* Main Wii-Style Paginated Channel Grid */}
          <main className="relative z-10 mx-auto flex w-full max-w-[1220px] flex-1 items-center gap-3 px-4 py-4 md:gap-5 md:px-8">
            <button
              type="button"
              aria-label="Previous channel page"
              disabled={page === 0}
              onClick={() => {
                soundEngine.playPop();
                setPage((p) => Math.max(0, p - 1));
              }}
              className={`${theme.isDark ? 'btn-3d btn-3d-glass-dark' : 'btn-3d btn-3d-glass'} hidden h-12 w-12 shrink-0 items-center justify-center rounded-full disabled:opacity-30 sm:flex`}
            >
              <ChevronLeft className="h-6 w-6" />
            </button>

            <div className="grid flex-1 grid-cols-2 gap-4 sm:grid-cols-2 md:grid-cols-4 md:gap-5 animate-os-enter" key={`page-${page}`}>
              {sortedPageChannels.map((ch) => {
                const isAstyCard = ch.id === 'esty-studio' || ch.id === 'profile';
                const isDragging = draggingId === ch.id;
                const isDragOver = dragOverId === ch.id && draggingId !== ch.id;
                return (
                  <div
                    key={ch.id}
                    data-channel-id={ch.id}
                    data-drop-channel={ch.id}
                    onPointerDown={(e) => {
                      if (e.button !== 0) return;
                      if ((e.target as HTMLElement).closest('[data-arrange-control]')) return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      pointerDragRef.current = {
                        channelId: ch.id,
                        startX: e.clientX,
                        startY: e.clientY,
                        offsetX: e.clientX - rect.left,
                        offsetY: e.clientY - rect.top,
                        width: rect.width,
                        height: rect.height,
                        active: false,
                        hoverChannelId: null,
                        hoverEmpty: false,
                        hoverPage: null,
                      };
                    }}
                    className={`relative rounded-[28px] transition-all duration-150 ${
                      draggingId ? 'select-none' : ''
                    } ${arrangeMode && !isDragging ? 'animate-channel-edit' : ''} ${
                      isDragging ? 'opacity-35 scale-95' : ''
                    } ${isDragOver ? 'scale-[1.03] ring-4 ring-offset-2' : ''}`}
                    style={
                      isDragOver
                        ? ({ '--tw-ring-color': theme.accent } as React.CSSProperties)
                        : undefined
                    }
                  >
                    <button
                      type="button"
                      onMouseEnter={() => {
                        if (!draggingId) soundEngine.playHover();
                      }}
                      onClick={() => {
                        if (arrangeMode || suppressClickRef.current) return;
                        soundEngine.playSelect();
                        setPreviewChannel(ch);
                      }}
                      onDoubleClick={() => {
                        if (arrangeMode || suppressClickRef.current) return;
                        launchChannel(ch);
                      }}
                      className={`channel-tile flex h-44 w-full flex-col justify-between rounded-[28px] p-5 text-left md:h-52 ${arrangeMode ? 'pb-14 md:pb-14' : ''}`}
                      style={{
                        backgroundColor: ch.artworkUrl ? ch.accent : theme.surfaceElevated,
                        color: ch.artworkUrl ? '#FFFFFF' : theme.ink,
                        border: `1.5px solid ${isDragOver ? theme.accent : theme.surfaceBorder}`,
                        boxShadow: '0 14px 36px rgba(17, 19, 21, 0.08)',
                      }}
                    >
                      {ch.artworkUrl && (
                        <>
                          <img
                            src={ch.artworkUrl}
                            alt=""
                            draggable={false}
                            referrerPolicy="no-referrer"
                            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-80"
                          />
                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                        </>
                      )}

                      <div className="relative z-10 flex w-full items-start justify-between">
                        {isAstyCard ? (
                          <AstyAvatarSvg asty={user.asty} size={58} showBackground={false} />
                        ) : (
                          <div
                            className="flex h-12 w-12 items-center justify-center rounded-2xl"
                            style={{
                              backgroundColor: ch.artworkUrl ? 'rgba(20,22,25,0.52)' : ch.accent,
                              color: '#FFFFFF',
                            }}
                          >
                            <ChannelIcon name={ch.iconName} className="h-6 w-6" />
                          </div>
                        )}
                      </div>

                      <div className="relative z-10">
                        <div className="font-display text-lg font-extrabold leading-tight tracking-tight truncate">
                          {ch.title}
                        </div>
                        <div
                          className="mt-0.5 text-xs font-medium truncate"
                          style={{ color: ch.artworkUrl ? 'rgba(255,255,255,0.82)' : theme.inkMuted }}
                        >
                          {ch.subtitle}
                        </div>
                      </div>
                    </button>

                    {/* Arrange Mode Controls */}
                    {arrangeMode && (
                      <div
                        data-arrange-control="true"
                        className="absolute inset-x-2 bottom-2 z-20 flex items-center justify-between gap-1 rounded-2xl bg-[#141619]/92 p-1.5 text-white"
                      >
                        <button
                          type="button"
                          aria-label={`Move ${ch.title} left`}
                          onClick={() => moveChannelOrder(ch.id, -1)}
                          className="rounded-lg p-1.5 hover:bg-white/15"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveChannelToPage(ch.id, ch.page === 0 ? 1 : 0)}
                          className="rounded-lg px-2 py-1 text-[10px] font-bold hover:bg-white/15 whitespace-nowrap"
                        >
                          P{ch.page === 0 ? '2' : '1'}
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${ch.title}`}
                          title={`Delete ${ch.title}`}
                          onClick={() => deleteChannel(ch.id)}
                          className="rounded-lg p-1.5 text-[#FF6B1A] hover:bg-white/15"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${ch.title} right`}
                          onClick={() => moveChannelOrder(ch.id, 1)}
                          className="rounded-lg p-1.5 hover:bg-white/15"
                        >
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Empty Account Welcome Panel when user has zero channels installed */}
              {user.channels.length === 0 && (
                <div
                  className={`${theme.isDark ? 'liquid-glass-dark' : 'liquid-glass'} col-span-full flex flex-col items-center justify-center gap-5 rounded-[34px] p-8 text-center md:p-12`}
                >
                  <AstyAvatarSvg asty={user.asty} size={96} animated />
                  <div className="max-w-lg space-y-1.5">
                    <h2 className="font-display text-2xl font-extrabold tracking-tight md:text-3xl">
                      Your Home Menu is Ready to Personalize
                    </h2>
                    <p className="text-sm leading-relaxed" style={{ color: theme.inkMuted }}>
                      New accounts start clean with zero pre-installed apps. Pick from 500 Aster Studio templates, grab apps from Asterisk-eShop, or load the built-in Citrus starter pack.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playSelect();
                        setScreen({ type: 'app', appId: 'aster-importer' });
                      }}
                      className="btn-3d btn-3d-accent rounded-2xl px-5 py-3 text-sm font-bold whitespace-nowrap"
                    >
                      Open Aster Studio (500 Templates)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playSelect();
                        setScreen({ type: 'app', appId: 'eshop' });
                      }}
                      className="btn-3d btn-3d-dark rounded-2xl px-5 py-3 text-sm font-bold whitespace-nowrap"
                    >
                      Browse Asterisk-eShop
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playInstall();
                        persistUser({
                          ...user,
                          channels: DEFAULT_CHANNELS,
                          notes: user.notes.length ? user.notes : DEFAULT_NOTES,
                          updatedAt: new Date().toISOString(),
                        });
                        showToast('Installed Citrus Starter Pack onto your Home Menu!');
                      }}
                      className={`${theme.isDark ? 'btn-3d btn-3d-glass-dark' : 'btn-3d btn-3d-glass'} rounded-2xl px-5 py-3 text-sm font-bold whitespace-nowrap`}
                    >
                      Install Starter Pack
                    </button>
                  </div>
                </div>
              )}

              {/* Open empty Wii-style slots to fill the 4×2 grid cleanly */}
              {user.channels.length > 0 &&
                Array.from({ length: Math.max(0, 8 - sortedPageChannels.length) }).map((_, i) => (
                  <button
                    key={`empty-${i}`}
                    type="button"
                    data-drop-empty={`empty-${i}`}
                    onClick={() => {
                      soundEngine.playSelect();
                      setScreen({ type: 'app', appId: i % 2 === 0 ? 'eshop' : 'aster-importer' });
                    }}
                    aria-label={i % 2 === 0 ? 'Open Asterisk-eShop to add channel' : 'Open Aster Studio templates to add channel'}
                    className={`${theme.isDark ? 'liquid-glass-dark' : 'liquid-glass-subtle'} flex h-44 w-full flex-col items-center justify-center rounded-[28px] border border-dashed text-xs font-bold transition-all hover:-translate-y-0.5 md:h-52 ${
                      dragOverId === `empty-${i}` ? 'scale-[1.02] ring-2' : ''
                    }`}
                    style={{
                      borderColor: dragOverId === `empty-${i}` ? theme.accent : theme.surfaceBorder,
                      color: dragOverId === `empty-${i}` ? theme.accent : theme.inkMuted,
                    }}
                  >
                    {draggingId ? 'Drop to move here' : i % 2 === 0 ? '+ Add from eShop' : '+ Pick Template (500)'}
                  </button>
                ))}
            </div>

            <button
              type="button"
              aria-label="Next channel page"
              disabled={page >= totalPages - 1}
              onClick={() => {
                soundEngine.playPop();
                setPage((p) => Math.min(totalPages - 1, p + 1));
              }}
              className={`${theme.isDark ? 'btn-3d btn-3d-glass-dark' : 'btn-3d btn-3d-glass'} hidden h-12 w-12 shrink-0 items-center justify-center rounded-full disabled:opacity-30 sm:flex`}
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </main>

          {/* Wii + Switch Liquid Glass Bottom Dock */}
          <footer className="relative z-10 px-4 pb-5 pt-2 md:px-8">
            <div
              className={`${theme.isDark ? 'liquid-glass-dark' : 'liquid-glass'} mx-auto flex max-w-[1220px] flex-wrap items-center justify-between gap-4 rounded-[30px] px-4 py-3 md:px-6`}
            >
              {/* Left: Active Asty Profile Button */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSelect();
                  setScreen({ type: 'app', appId: 'profile' });
                }}
                className="flex items-center gap-3 rounded-2xl pr-3 transition-transform hover:scale-[1.02] whitespace-nowrap shrink-0"
              >
                <AstyAvatarSvg asty={user.asty} size={46} />
                <div className="hidden text-left sm:block">
                  <div className="font-display text-sm font-extrabold leading-tight">{user.displayName}</div>
                  <div className="text-[11px]" style={{ color: theme.inkMuted }}>
                    {user.branding.handle}
                  </div>
                </div>
              </button>

              {/* Center: Quick Dock Actions */}
              <div className="flex items-center gap-1.5 sm:gap-2">
                {(
                  [
                    { id: 'eshop', icon: 'bag', label: 'eShop' },
                    { id: 'citrus-run', icon: 'gamepad', label: 'Citrus Run' },
                    { id: 'esty-studio', icon: 'smile', label: 'Asty Studio' },
                    { id: 'aster-importer', icon: 'package', label: 'Aster Studio' },
                    { id: 'file-manager', icon: 'folder', label: 'File Manager' },
                    { id: 'music-lounge', icon: 'music', label: 'Music Lounge' },
                    { id: 'themes-sound', icon: 'sliders', label: 'Themes & Sound' },
                  ] as const
                ).map((dock) => (
                  <button
                    key={dock.id}
                    type="button"
                    aria-label={dock.label}
                    title={dock.label}
                    onMouseEnter={() => soundEngine.playHover()}
                    onClick={() => {
                      soundEngine.playSelect();
                      setScreen({ type: 'app', appId: dock.id });
                    }}
                    className={`${theme.isDark ? 'btn-3d btn-3d-glass-dark' : 'btn-3d btn-3d-glass'} relative flex h-11 w-11 items-center justify-center rounded-2xl`}
                  >
                    <ChannelIcon name={dock.icon} className="h-5 w-5" />
                  </button>
                ))}
              </div>

              {/* Right: Pages, Arrange, Music Toggle, Clock */}
              <div className="flex items-center gap-2 shrink-0">
                <div className="flex gap-1 rounded-xl p-1" style={{ backgroundColor: theme.bg }}>
                  {Array.from({ length: totalPages }).map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      data-drop-page={i}
                      aria-label={`Channel Page ${i + 1}`}
                      onClick={() => {
                        soundEngine.playPop();
                        setPage(i);
                      }}
                      className={`rounded-lg px-2.5 py-1 text-xs font-bold tabular-nums transition-all ${
                        dragOverPage === i ? 'scale-110 ring-2' : ''
                      }`}
                      style={{
                        backgroundColor:
                          dragOverPage === i ? theme.accent : page === i ? theme.activeChipBg : 'transparent',
                        color:
                          dragOverPage === i
                            ? theme.accentContrast
                            : page === i
                              ? theme.activeChipInk
                              : theme.inkMuted,
                      }}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  aria-label={arrangeMode ? 'Done arranging channels' : 'Arrange channels'}
                  onClick={() => {
                    soundEngine.playPop();
                    setArrangeMode((m) => !m);
                  }}
                  className="flex h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-bold whitespace-nowrap"
                  style={{
                    backgroundColor: arrangeMode ? theme.accent : theme.bg,
                    color: arrangeMode ? theme.accentContrast : theme.ink,
                  }}
                >
                  <LayoutGrid className="h-4 w-4" />
                  <span className="hidden lg:inline">{arrangeMode ? 'Done' : 'Arrange'}</span>
                </button>

                <button
                  type="button"
                  aria-label={theme.isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                  aria-pressed={theme.isDark}
                  title={theme.isDark ? 'Light Mode' : 'Dark Mode'}
                  onClick={handleToggleDarkMode}
                  className="flex h-10 w-10 items-center justify-center rounded-xl transition-colors"
                  style={{
                    backgroundColor: theme.isDark ? theme.activeChipBg : theme.bg,
                    color: theme.isDark ? theme.activeChipInk : theme.ink,
                  }}
                >
                  {theme.isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>

                <button
                  type="button"
                  aria-label={user.preferences.musicEnabled ? 'Mute background music' : 'Play background music'}
                  onClick={() => {
                    soundEngine.unlock();
                    const next = !user.preferences.musicEnabled;
                    updatePreferences({ musicEnabled: next });
                    if (next) soundEngine.startBgm();
                    else soundEngine.stopBgm();
                  }}
                  className="flex h-10 w-10 items-center justify-center rounded-xl"
                  style={{ backgroundColor: theme.bg }}
                >
                  {user.preferences.musicEnabled ? (
                    <Volume2 className="h-4 w-4" />
                  ) : (
                    <VolumeX className="h-4 w-4" />
                  )}
                </button>

                <div className="hidden pl-1 font-display text-sm font-bold tabular-nums sm:block">
                  {clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>

                <div className="flex items-center gap-1 border-l pl-2" style={{ borderColor: theme.surfaceBorder }}>
                  <button
                    type="button"
                    aria-label="Sleep Mode"
                    title="Sleep Mode"
                    onClick={() => {
                      soundEngine.playPop();
                      soundEngine.stopBgm();
                      setSleepMode(true);
                    }}
                    className="flex h-10 w-10 items-center justify-center rounded-xl transition-colors hover:opacity-85"
                    style={{ backgroundColor: theme.bg, color: theme.ink }}
                  >
                    <Moon className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Restart Star OS"
                    title="Restart OS"
                    onClick={() => {
                      soundEngine.playInstall();
                      window.location.reload();
                    }}
                    className="flex h-10 w-10 items-center justify-center rounded-xl transition-colors hover:opacity-85"
                    style={{ backgroundColor: theme.bg, color: theme.ink }}
                  >
                    <RefreshCw className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Shutdown Star OS"
                    title="Shutdown OS"
                    onClick={() => {
                      soundEngine.playBack();
                      soundEngine.stopBgm();
                      setShutdownState(true);
                    }}
                    className="flex h-10 w-10 items-center justify-center rounded-xl transition-colors hover:opacity-85"
                    style={{ backgroundColor: theme.bg, color: theme.isDark ? '#FF8A5B' : '#C94312' }}
                  >
                    <PowerOff className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </footer>

          {/* Wii-Style Channel Preview Curtain Modal */}
          {previewChannel && (
            <div
              className="fixed inset-0 z-40 flex items-center justify-center bg-black/52 p-4"
              onClick={() => setPreviewChannel(null)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-lg overflow-hidden rounded-[34px] shadow-2xl animate-os-enter"
                style={{
                  backgroundColor: theme.surfaceElevated,
                  color: theme.ink,
                  border: `1.5px solid ${theme.surfaceBorder}`,
                }}
              >
                <div
                  className="relative flex h-44 flex-col justify-end p-6"
                  style={{ backgroundColor: previewChannel.accent }}
                >
                  {previewChannel.artworkUrl && (
                    <img
                      src={previewChannel.artworkUrl}
                      alt={previewChannel.title}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 h-full w-full object-cover opacity-75"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                  <button
                    type="button"
                    aria-label="Close channel preview"
                    onClick={() => {
                      soundEngine.playBack();
                      setPreviewChannel(null);
                    }}
                    className="absolute right-4 top-4 rounded-full bg-black/45 p-2 text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                  <div className="relative z-10 flex items-center gap-4 text-white">
                    {previewChannel.id === 'esty-studio' || previewChannel.id === 'profile' ? (
                      <AstyAvatarSvg asty={user.asty} size={72} showBackground={false} />
                    ) : (
                      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-black/45">
                        <ChannelIcon name={previewChannel.iconName} className="h-8 w-8" />
                      </div>
                    )}
                    <div>
                      <h2 className="font-display text-3xl font-extrabold leading-tight">
                        {previewChannel.title}
                      </h2>
                      <div className="text-sm text-white/85">{previewChannel.subtitle}</div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 p-6">
                  <div className="flex gap-2">
                    {previewChannel.kind === 'aster' && previewChannel.asterId && (
                      <button
                        type="button"
                        onClick={() => {
                          const ast = user.installedAsters.find(
                            (a) => a.metadata.id === previewChannel.asterId,
                          );
                          if (ast) handleDownloadAster(ast);
                        }}
                        className="flex items-center gap-1.5 rounded-2xl px-4 py-3 text-xs font-bold"
                        style={{ backgroundColor: theme.bg }}
                      >
                        <Download className="h-4 w-4" />
                        Download .ast
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteChannel(previewChannel.id)}
                      aria-label={`Delete ${previewChannel.title}`}
                      className="flex items-center gap-1.5 rounded-2xl px-4 py-3 text-xs font-bold transition-opacity hover:opacity-85"
                      style={{
                        backgroundColor: theme.bg,
                        color: theme.isDark ? '#FF8A5B' : '#C94312',
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playBack();
                        setPreviewChannel(null);
                      }}
                      className="rounded-2xl px-5 py-3 text-sm font-semibold"
                      style={{ backgroundColor: theme.bg }}
                    >
                      Menu
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => launchChannel(previewChannel)}
                    className="flex items-center gap-2 rounded-2xl px-7 py-3 font-display text-base font-extrabold shadow-lg transition-transform hover:scale-105"
                    style={{ backgroundColor: theme.accent, color: theme.accentContrast }}
                  >
                    <Play className="h-4 w-4" />
                    Start
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Floating pointer-dragged channel tile (preserves custom cursor with zero native OS drag ghost) */}
      {draggingId && dragFloatPos && (() => {
        const draggedCh = user.channels.find((c) => c.id === draggingId);
        if (!draggedCh) return null;
        const isAstyCard = draggedCh.id === 'esty-studio' || draggedCh.id === 'profile';
        return (
          <div
            aria-hidden="true"
            className="pointer-events-none fixed z-[80] overflow-hidden rounded-[28px] p-5 shadow-2xl"
            style={{
              left: dragFloatPos.x - dragFloatPos.offsetX,
              top: dragFloatPos.y - dragFloatPos.offsetY,
              width: dragFloatPos.width,
              height: dragFloatPos.height,
              transform: 'scale(1.04) rotate(-1.2deg)',
              backgroundColor: draggedCh.artworkUrl ? draggedCh.accent : theme.surfaceElevated,
              color: draggedCh.artworkUrl ? '#FFFFFF' : theme.ink,
              border: `2px solid ${theme.accent}`,
            }}
          >
            {draggedCh.artworkUrl && (
              <>
                <img
                  src={draggedCh.artworkUrl}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover opacity-80"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
              </>
            )}
            <div className="relative z-10 flex h-full flex-col justify-between">
              <div>
                {isAstyCard ? (
                  <AstyAvatarSvg asty={user.asty} size={58} showBackground={false} />
                ) : (
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-2xl"
                    style={{
                      backgroundColor: draggedCh.artworkUrl ? 'rgba(20,22,25,0.52)' : draggedCh.accent,
                      color: '#FFFFFF',
                    }}
                  >
                    <ChannelIcon name={draggedCh.iconName} className="h-6 w-6" />
                  </div>
                )}
              </div>
              <div>
                <div className="font-display text-lg font-extrabold leading-tight truncate">
                  {draggedCh.title}
                </div>
                <div
                  className="mt-0.5 text-xs font-medium truncate"
                  style={{ color: draggedCh.artworkUrl ? 'rgba(255,255,255,0.82)' : theme.inkMuted }}
                >
                  {draggedCh.subtitle}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {fileDropActive && (
        <div className="pointer-events-none fixed inset-0 z-[90] flex items-center justify-center bg-black/45 p-6 backdrop-blur-sm">
          <div
            className={`${theme.isDark ? 'liquid-glass-dark' : 'liquid-glass'} rounded-[32px] px-8 py-7 text-center shadow-2xl`}
            style={{ border: `2px dashed ${theme.accent}`, color: theme.ink }}
          >
            <Upload className="mx-auto mb-3 h-10 w-10" style={{ color: theme.accent }} />
            <div className="font-display text-2xl font-extrabold">
              Drop .aty or .ast Files into Star OS
            </div>
            <p className="mt-1 text-sm" style={{ color: theme.inkMuted }}>
              Release to import an Asty avatar (.aty) or install an Aster app (.ast / .html) onto your Home Menu
            </p>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="pointer-events-none fixed left-1/2 top-20 z-[100] -translate-x-1/2 rounded-2xl px-5 py-2.5 text-sm font-bold shadow-2xl animate-os-enter"
          style={{
            backgroundColor: theme.consoleBg,
            color: theme.consoleInk,
            border: `1px solid ${theme.surfaceBorder}`,
          }}
        >
          {toast}
        </div>
      )}

      {/* Sleep Mode Overlay */}
      {sleepMode && (
        <div
          onClick={() => {
            soundEngine.playPop();
            if (user.preferences.musicEnabled) soundEngine.startBgm();
            setSleepMode(false);
          }}
          className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-black/92 p-6 text-white cursor-pointer animate-os-enter select-none"
        >
          <div className="flex flex-col items-center gap-5 text-center">
            <div className="animate-pulse">
              <AstyAvatarSvg asty={user.asty} size={110} animated />
            </div>
            <div className="font-display text-5xl font-extrabold tracking-tight tabular-nums">
              {clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
            <div className="text-sm font-medium text-white/60">
              Asterisk 2 Kinnow Sleep Mode — Tap or click anywhere to wake up
            </div>
          </div>
        </div>
      )}

      {/* Shutdown Power-Down Overlay */}
      {shutdownState && (
        <div className="fixed inset-0 z-[210] flex flex-col items-center justify-center bg-black p-6 text-white select-none animate-os-enter">
          <div className="flex flex-col items-center gap-6 text-center max-w-md">
            <div
              className="flex h-20 w-20 items-center justify-center rounded-3xl bg-neutral-900 shadow-2xl border border-neutral-800"
              style={{ color: theme.accent }}
            >
              <Power className="h-9 w-9" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-extrabold">Asterisk 2 Kinnow Powered Off</h2>
              <p className="mt-1 text-xs text-neutral-400">
                Session suspended safely. Your channels, saves, and photos remain persisted in IndexedDB.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playInstall();
                setShutdownState(false);
                if (user.preferences.musicEnabled) soundEngine.startBgm();
              }}
              className="btn-3d btn-3d-accent rounded-2xl px-7 py-3 text-sm font-bold shadow-xl"
            >
              Power On Asterisk 2 Kinnow
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
