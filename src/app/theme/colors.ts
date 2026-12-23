/**
 * Semantic colours for the screens.
 *
 * Dark values are the literals the screens used before they were themed, so moving a
 * style to tokens leaves dark mode unchanged; near-duplicates are kept apart for that
 * reason. Light text tokens reach WCAG AA (4.5:1) on every surface they are meant for.
 * `./literalTokens.ts` lists which token replaces which literal.
 */

const darkColors = {
  // Surfaces, from the page up
  background: '#1a1a1a',
  surface: '#2a2a2a', // cards, inputs, dialogs, search field
  surfacePanel: '#222', // sidebar, sections, sheets, metadata bar
  surfacePanelHeader: '#1e1e1e',
  surfacePopover: '#2c2c2c',
  control: '#333', // neutral buttons, chips and options
  controlStrong: '#3a3a3a', // count badges, avatar fallback, secondary button
  controlDisabled: '#444',
  thumbnail: '#333', // behind a thumbnail while it loads or is missing
  thumbnailCompact: '#2a2a2a',

  // Login and backend setup, which use a black page
  authBackground: '#000',
  authInput: '#0d0d0d',
  authPanel: '#111',

  // Lines
  borderFaint: '#222',
  borderSubtle: '#2a2a2a',
  border: '#333',
  borderControl: '#3a3a3a',
  borderStrong: '#444',
  borderStrongest: '#555',

  // Text and icons on the surfaces above, strongest first
  text: '#fff',
  textSoft: '#ddd',
  textBody: '#ccc',
  textSecondary: '#aaa',
  textMuted: '#888', // also input placeholders
  textSubtle: '#666',
  textFaint: '#555',
  iconMuted: '#777',
  iconInactive: '#666',

  // Primary
  primary: '#0a7ea4', // fills only; text, icons and outlines use `accent`
  onPrimary: '#fff', // on `primary`, `danger` and `controlDisabled`
  accent: '#0a7ea4',
  brand: '#00d9ff', // cyan button fill on login and setup
  onBrand: '#000',
  brandText: '#00d9ff', // cyan text, outlines and indicators

  // Selected and tagged
  selected: '#1e3a4a',
  onSelected: '#7dd3f0',
  selectedSubtle: '#0a1e28',
  selectedRow: '#2a3a44',
  selectedTint: 'rgba(10,126,164,0.1)',
  tag: '#2a3a4a',
  onTag: '#5bc4e8',

  // Status
  error: '#f66', // message text and invalid-field outline
  errorSurface: '#332222',
  onErrorSurface: '#ff8b8b',
  errorResult: '#2a0d0d',
  success: '#4caf50',
  successResult: '#0d2a1a',
  warning: '#fa0',
  rating: '#f5c518',
  danger: '#c0392b', // confirm-delete button, with `onPrimary` text
  dangerControl: '#5a2222', // muted destructive buttons, with `text` on top
  dangerControlAlt: '#5a2a2a',
  dangerBorder: '#5a2222',

  // Switch
  switchTrackOff: '#444',
  switchThumb: '#fff',

  // Snackbar
  snackbar: '#333',
  onSnackbar: '#fff',

  // Behind dialogs, menus and the sidebar
  scrimLight: 'rgba(0,0,0,0.4)',
  scrim: 'rgba(0,0,0,0.5)',
  scrimSidebar: 'rgba(0,0,0,0.55)',
  scrimStrong: 'rgba(0,0,0,0.6)',
  shadow: '#000',

  // On video and thumbnails: the same in both themes (asserted in tests)
  videoBackground: '#000',
  videoControls: '#111',
  videoScrim: 'rgba(0,0,0,0.8)', // duration badge, playback error
  videoPressed: 'rgba(255,255,255,0.15)',
  videoAccent: '#0a7ea4',
  videoRail: '#444',
  onVideo: '#fff',
  onVideoSoft: 'rgba(255,255,255,0.7)',
  onVideoBody: '#ccc',
  onVideoSecondary: '#aaa',
  onVideoSubtle: '#666',
  watchedTrack: 'rgba(255,255,255,0.2)',
  watchedFill: '#f00',
} as const;

export type ColorToken = keyof typeof darkColors;
export type AppColors = Readonly<Record<ColorToken, string>>;

const lightColors: AppColors = {
  // Tokens not overridden below look the same in both themes.
  ...darkColors,

  background: '#f5f5f5',
  surface: '#ffffff',
  surfacePanel: '#eeeeee',
  surfacePanelHeader: '#e4e4e4',
  surfacePopover: '#ffffff',
  control: '#e0e0e0',
  controlStrong: '#d4d4d4',
  controlDisabled: '#767676',
  thumbnail: '#dcdcdc',
  thumbnailCompact: '#dcdcdc',

  authBackground: '#ffffff',
  authInput: '#f5f5f5',
  authPanel: '#eeeeee',

  borderFaint: '#e4e4e4',
  borderSubtle: '#dedede',
  border: '#d0d0d0',
  borderControl: '#c4c4c4',
  borderStrong: '#b4b4b4',
  borderStrongest: '#8c8c8c',

  text: '#1a1a1a',
  textSoft: '#2a2a2a',
  textBody: '#333333',
  textSecondary: '#4a4a4a',
  textMuted: '#525252',
  textSubtle: '#555555',
  textFaint: '#5a5a5a',
  iconMuted: '#6a6a6a',
  iconInactive: '#757575',

  accent: '#086885',
  brandText: '#006b7d',

  selected: '#d6ebf3',
  onSelected: '#075a76',
  selectedSubtle: '#e6f3f8',
  selectedRow: '#dcebf2',
  tag: '#dbe9f3',
  onTag: '#0a5f7d',

  error: '#b3261e',
  errorSurface: '#fdecec',
  onErrorSurface: '#b3261e',
  errorResult: '#fdecec',
  success: '#1b6e2a',
  successResult: '#e3f4ea',
  warning: '#7a5000',
  rating: '#9a6a00',
  dangerControl: '#f6cccc',
  dangerControlAlt: '#f6cccc',
  dangerBorder: '#d98a8a',

  switchTrackOff: '#b4b4b4',
};

export const palettes: Record<'dark' | 'light', AppColors> = {
  dark: darkColors,
  light: lightColors,
};
