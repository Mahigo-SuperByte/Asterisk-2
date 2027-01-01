export type AstyAccessory =
  | 'none'
  | 'asterisk'
  | 'hat'
  | 'turban'
  | 'topi'
  | 'crown'
  | 'beanie'
  | 'shades'
  | 'headphones'
  | 'sprout';

export type AstyEyeStyle = 'classic' | 'tall' | 'playful' | 'wink' | 'chill';

export interface AstyAvatar {
  name: string;
  bodyColor: string;
  faceColor: string;
  outlineColor: string;
  bgColor: string;
  accessory: AstyAccessory;
  accessoryColor: string;
  secondaryAccessoryColor: string;
  eyeStyle: AstyEyeStyle;
  eyeSpacing: number; // 0.7 to 1.3
  smirkTilt: number; // 0.2 to 1.4 (controls smile curve depth & width; key retained for compatibility)
  mouthOffsetX?: number; // -10 to 10 (horizontal shift; negative pushes left)
  mouthRotation?: number; // -25 to 25 degrees (positive lifts left side for smirk)
  blush: boolean;
  cornerRadius: number; // 14 to 34
  showAsteriskPin: boolean;
}

export type ThemeId =
  | 'citrus-daylight'
  | 'midnight-carbon'
  | 'mandarin-dusk'
  | 'mosambi-fresh'
  | 'lemon-zest';

export type MusicTrackId =
  | 'citrus-wii'
  | 'mosambi-breeze'
  | 'lemon-lounge'
  | 'carbon-drift'
  | 'artisan-chic'
  | 'market'
  | 'community-bakery'
  | 'mahigo-plaza';

export type CursorStyleId = 'citrus-reticle' | 'wii-pointer' | 'asterisk-orbit';

export interface OsPreferences {
  theme: ThemeId;
  musicEnabled: boolean;
  musicVolume: number; // 0..1
  sfxEnabled: boolean;
  sfxVolume: number; // 0..1
  musicTrack: MusicTrackId;
  customCursor: boolean;
  cursorStyle: CursorStyleId;
  cursorScale: number; // 0.8..1.4
  reduceMotion: boolean;
  lastLightTheme?: ThemeId;
  lastDarkTheme?: ThemeId;
  osBaseVersion?: string;
  osVersion?: string;
  osCodename?: string;
}

export type AsterCategory = 'game' | 'app' | 'utility';

export interface AsterMetadata {
  id: string;
  title: string;
  version: string;
  author: string;
  category: AsterCategory;
  accent: string;
  icon: string;
  permissions: string[];
  modules?: string[];
  description: string;
  price?: number;
  createdAt?: string;
}

export interface AsterArchive {
  format: 'ASTER-AST/1.0';
  metadata: AsterMetadata;
  amdRaw: string;
  entry: 'index.html';
  data: string; // Custom HTML document string
  checksum: string;
  installedAt?: string;
  source?: 'eshop' | 'import' | 'studio';
}

export type BuiltinChannelId =
  | 'esty-studio'
  | 'eshop'
  | 'citrus-run'
  | 'aster-importer'
  | 'themes-sound'
  | 'profile'
  | 'sketch'
  | 'notes'
  | 'calculator'
  | 'music-lounge'
  | 'photo-booth'
  | 'file-manager'
  | 'game-packager'
  | 'clock-timer'
  | 'settings';

export interface ChannelItem {
  id: string;
  title: string;
  subtitle: string;
  kind: 'builtin' | 'aster';
  category: 'system' | 'game' | 'app' | 'utility';
  accent: string;
  accentSecondary: string;
  page: number; // 0 or 1
  order: number;
  asterId?: string;
  artworkUrl?: string;
  iconName: string;
}

export interface CitrusNote {
  id: string;
  title: string;
  body: string;
  color: string;
  updatedAt: string;
}

export interface BrandingProfile {
  handle: string;
  bio: string;
  website: string;
  location: string;
  role: string;
  favoriteCitrus: 'Orange' | 'Lemon' | 'Mosambi';
}

export interface UserRecord {
  id: string;
  username: string;
  displayName: string;
  coins: number;
  highScore: number;
  setupCompleted: boolean;
  createdAt: string;
  updatedAt: string;
  branding: BrandingProfile;
  asty: AstyAvatar;
  preferences: OsPreferences;
  channels: ChannelItem[];
  ownedEshopIds: string[];
  installedAsters: AsterArchive[];
  notes: CitrusNote[];
}

export interface EshopItem {
  id: string;
  title: string;
  subtitle: string;
  category: AsterCategory;
  price: number;
  accent: string;
  accentSecondary: string;
  author: string;
  version: string;
  rating: string;
  sizeLabel: string;
  description: string;
  highlights: string[];
  iconName: string;
  artworkUrl?: string;
  buildArchive: () => AsterArchive;
}

export type OsFileSourceApp =
  | 'asty-photo-booth'
  | 'citrus-sketch'
  | 'asty-studio'
  | 'aster-app'
  | 'upload';

export interface StoredOsFile {
  id: string;
  userId: string;
  name: string;
  sourceApp: OsFileSourceApp;
  sourceTitle: string;
  mimeType: string;
  dataUrl: string;
  bytes: number;
  createdAt: string;
}

