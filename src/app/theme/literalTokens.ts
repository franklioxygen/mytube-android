/**
 * Which token replaces each hard-coded colour when a style is converted. Take the
 * first entry whose `use` matches; for text and icons what counts is the surface
 * underneath. If one style (e.g. a shared `buttonText`) sits on both a `primary` and a
 * `control` button, split it: the two differ in light mode.
 *
 * Reference data for conversions and tests; app code must not import it.
 */

import type { ColorToken } from './colors';

interface TokenChoice {
  token: ColorToken;
  use: string;
}

export const LITERAL_TO_TOKENS: Record<string, readonly TokenChoice[]> = {
  '#fff': [
    { token: 'onVideo', use: 'text/icon on the player, its controls or a duration badge; slider thumb' },
    { token: 'onPrimary', use: 'text/icon on primary (#0a7ea4), danger (#c0392b) or disabled (#444) fills' },
    { token: 'switchThumb', use: 'Switch thumbColor' },
    { token: 'onSnackbar', use: 'snackbar text' },
    { token: 'text', use: 'any other text/icon, including on control (#333) and muted red (#5a2222, #5a2a2a) buttons' },
  ],
  '#ddd': [{ token: 'textSoft', use: 'text' }],
  '#ccc': [
    { token: 'onVideoBody', use: 'time labels in the player controls' },
    { token: 'textBody', use: 'any other text' },
  ],
  '#aaa': [
    { token: 'onVideoSecondary', use: 'text on the playback error overlay' },
    { token: 'textSecondary', use: 'any other text/icon' },
  ],
  '#888': [{ token: 'textMuted', use: 'text, icon, placeholderTextColor' }],
  '#777': [{ token: 'iconMuted', use: 'sidebar toggle glyph' }],
  '#666': [
    { token: 'onVideoSubtle', use: 'placeholder text inside the black video area' },
    { token: 'iconInactive', use: 'glyph fill, unrated star' },
    { token: 'textSubtle', use: 'text, including on an empty thumbnail; placeholderTextColor' },
  ],
  '#555': [
    { token: 'borderStrongest', use: 'border' },
    { token: 'textFaint', use: 'text, icon, placeholderTextColor' },
  ],
  '#444': [
    { token: 'videoRail', use: 'progress slider rail' },
    { token: 'switchTrackOff', use: 'Switch trackColor.false' },
    { token: 'controlDisabled', use: 'disabled button background' },
    { token: 'borderStrong', use: 'border' },
  ],
  '#3a3a3a': [
    { token: 'borderControl', use: 'border' },
    { token: 'controlStrong', use: 'badge, avatar fallback or secondary button background' },
  ],
  '#333': [
    { token: 'thumbnail', use: 'background of a thumbnail container' },
    { token: 'snackbar', use: 'snackbar background' },
    { token: 'border', use: 'border, or a 1px divider drawn as a background' },
    { token: 'control', use: 'button, chip, option or input-row background' },
  ],
  '#2c2c2c': [{ token: 'surfacePopover', use: 'sort menu background' }],
  '#2a2a2a': [
    { token: 'thumbnailCompact', use: 'missing thumbnail in the Up Next list' },
    { token: 'borderSubtle', use: 'border, or a 1px divider drawn as a background' },
    { token: 'surface', use: 'card, input, dialog or menu background' },
  ],
  '#222': [
    { token: 'borderFaint', use: 'border, or a 1px divider drawn as a background' },
    { token: 'surfacePanel', use: 'sidebar, section, sheet or bar background' },
  ],
  '#1e1e1e': [{ token: 'surfacePanelHeader', use: 'sidebar section header' }],
  '#1a1a1a': [{ token: 'background', use: 'page, header or in-dialog input background' }],
  '#111': [
    { token: 'videoControls', use: 'player controls bar' },
    { token: 'authPanel', use: 'connection test result on the setup screen' },
  ],
  '#0d0d0d': [{ token: 'authInput', use: 'input on login and setup' }],
  '#000': [
    { token: 'shadow', use: 'shadowColor' },
    { token: 'onBrand', use: 'text on the cyan button' },
    { token: 'authBackground', use: 'login and setup page' },
    { token: 'videoBackground', use: 'player and Up Next thumbnail background' },
  ],

  '#0a7ea4': [
    { token: 'videoAccent', use: 'player control icon and progress fill' },
    { token: 'primary', use: 'backgroundColor; Switch trackColor.true' },
    { token: 'accent', use: 'text, icon, border, RefreshControl/spinner colour' },
  ],
  '#00d9ff': [
    { token: 'brand', use: 'button background' },
    { token: 'brandText', use: 'text, border, tab underline, spinner' },
  ],
  '#1e3a4a': [{ token: 'selected', use: 'active row, toggle or filter banner background' }],
  '#7dd3f0': [{ token: 'onSelected', use: 'filter banner text' }],
  '#0a1e28': [{ token: 'selectedSubtle', use: 'active tab background' }],
  '#2a3a44': [{ token: 'selectedRow', use: 'active author row background' }],
  'rgba(10,126,164,0.1)': [{ token: 'selectedTint', use: 'active option in a dialog' }],
  '#2a3a4a': [{ token: 'tag', use: 'tag chip background' }],
  '#5bc4e8': [{ token: 'onTag', use: 'tag chip text' }],

  '#f66': [{ token: 'error', use: 'error text, invalid-field border' }],
  '#332222': [{ token: 'errorSurface', use: 'error box background' }],
  '#ff8b8b': [{ token: 'onErrorSurface', use: 'text in an error box or failed card' }],
  '#2a0d0d': [{ token: 'errorResult', use: 'failed connection test background' }],
  '#4caf50': [{ token: 'success', use: 'success text' }],
  '#0d2a1a': [{ token: 'successResult', use: 'passed connection test background' }],
  '#fa0': [{ token: 'warning', use: 'login countdown text' }],
  '#f5c518': [{ token: 'rating', use: 'filled star' }],
  '#c0392b': [{ token: 'danger', use: 'confirm-delete button background' }],
  '#5a2222': [
    { token: 'dangerBorder', use: 'border' },
    { token: 'dangerControl', use: 'destructive button background' },
  ],
  '#5a2a2a': [{ token: 'dangerControlAlt', use: 'destructive button background' }],
  '#f00': [{ token: 'watchedFill', use: 'watched progress on a thumbnail' }],

  'rgba(0,0,0,0.4)': [{ token: 'scrimLight', use: 'backdrop' }],
  'rgba(0,0,0,0.5)': [{ token: 'scrim', use: 'backdrop' }],
  'rgba(0,0,0,0.55)': [{ token: 'scrimSidebar', use: 'backdrop' }],
  'rgba(0,0,0,0.6)': [{ token: 'scrimStrong', use: 'backdrop' }],
  'rgba(0,0,0,0.8)': [{ token: 'videoScrim', use: 'duration badge, playback error overlay' }],
  'rgba(255,255,255,0.15)': [{ token: 'videoPressed', use: 'pressed player control' }],
  'rgba(255,255,255,0.2)': [{ token: 'watchedTrack', use: 'watched progress track' }],
  'rgba(255,255,255,0.7)': [{ token: 'onVideoSoft', use: 'large play icon over the video' }],
  // 'transparent' stays a literal.
};
