export const CLIO_COLOR_SWATCHES = [
  '#616161',
  '#367B9C',
  '#FFA5A4',
  '#83D17F',
  '#FFAC7B',
  '#8E3F64',
  '#C75300',
  '#009CEC',
  '#62D6B1',
  '#9EEDCB',
  '#F9A2C4',
  '#BBDA81',
  '#DFD3F8',
  '#D6C4A5',
  '#FFD478',
  '#6AC9DE',
  '#EABBB0',
  '#BFC2E1',
  '#DADADA',
  '#CDE2F5',
] as const;

export function isLightColor(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  // Relative luminance heuristic for crisp text legibility
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62;
}

export function getContrastingTextColor(bgHex: string): string {
  return isLightColor(bgHex) ? '#0f172a' : '#ffffff';
}

export const COURT_RULE_SERVICE_TYPES = [
  'Electronic Service',
  'Personal / Hand Delivery',
  'Regular Mail',
  'Mail Outside State',
  'Mail Outside Country',
  'Express Mail',
  'Express Mail Outside Country',
  'Fax Service',
  'EFS (Electronic Filing Service)',
  'Certified Mail',
  'Overnight Courier',
] as const;

export const COURT_RULE_JURISDICTIONS = [
  'California Superior Court — Los Angeles',
  'California Superior Court — San Francisco',
  'Federal — U.S. District Court (N.D. Cal.)',
  'Federal — U.S. District Court (S.D.N.Y.)',
  'New York Supreme Court — New York County',
  'Texas District Courts — Civil',
  'Florida Circuit Courts — Civil',
  'Illinois Circuit Court — Cook County',
] as const;
