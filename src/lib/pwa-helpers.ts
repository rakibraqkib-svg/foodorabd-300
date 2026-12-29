export const PWA_SHORT_NAME = 'Foodron BD';
export const PWA_THEME_COLOR = '#E21B70';
export const PWA_MAX_SHORT_NAME_LENGTH = 12;

export function isIOSUserAgent(userAgent: string): boolean {
  return /iphone|ipad|ipod/i.test(userAgent || '');
}

export function isStandaloneDisplayMode(params: {
  displayModeStandalone?: boolean;
  navigatorStandalone?: boolean;
}): boolean {
  return Boolean(params.displayModeStandalone || params.navigatorStandalone);
}

export function isValidPWAShortName(shortName: string): boolean {
  const trimmed = shortName.trim();
  return trimmed.length > 0 && trimmed.length <= PWA_MAX_SHORT_NAME_LENGTH;
}
