import { createTheme } from '@mui/material/styles'

/**
 * MUI theme built from the Malisiova design tokens (src/styles/design-system.css, same values):
 * brand green #2a7a45 carries white text at 5.3:1; semantic colours pass AA on white; neutrals are
 * tinted towards the brand; 8px grid; 44px targets; one visible focus indicator per control.
 */
export const tokens = {
  brand50: '#effaf3',
  brand200: '#b8eac9',
  brand700: '#2a7a45',
  brand800: '#225d36',
  brand900: '#1a4227',
  accent: '#e8a317',
  warning: '#a35c00',
  danger: '#b42318',
  info: '#1f5f9e',
  text: '#16261d',
  textMuted: '#4a5a51',
  border: '#dfe6e2',
  borderStrong: '#9aaba1',
  surface: '#ffffff',
  background: '#f5f8f6',
  subtle: '#eaf0ec',
  radius: 8,
  radiusLg: 12,
  font: "'Noto Sans', 'Segoe UI', Roboto, system-ui, -apple-system, sans-serif",
}

const focusHalo = 'rgba(42, 122, 69, 0.18)'
const dangerHalo = 'rgba(180, 35, 24, 0.16)'

export const theme = createTheme({
  palette: {
    primary: { main: tokens.brand700, dark: tokens.brand800, light: tokens.brand50, contrastText: '#ffffff' },
    secondary: { main: tokens.textMuted, contrastText: '#ffffff' },
    success: { main: tokens.brand700, contrastText: '#ffffff' },
    warning: { main: tokens.warning, contrastText: '#ffffff' },
    error: { main: tokens.danger, contrastText: '#ffffff' },
    info: { main: tokens.info, contrastText: '#ffffff' },
    text: { primary: tokens.text, secondary: tokens.textMuted },
    background: { default: tokens.background, paper: tokens.surface },
    divider: tokens.border,
  },
  shape: { borderRadius: tokens.radius },
  typography: {
    fontFamily: tokens.font,
    button: { textTransform: 'none', fontWeight: 600, fontSize: '1rem' },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { minHeight: 44, paddingInline: 20 } },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        // Focus: the field's own border turns green and thickens, with a soft halo of the same hue.
        root: {
          backgroundColor: tokens.surface,
          '&.Mui-focused': { boxShadow: `0 0 0 3px ${focusHalo}` },
          '&.Mui-focused.Mui-error': { boxShadow: `0 0 0 3px ${dangerHalo}` },
          '& .MuiOutlinedInput-notchedOutline': { borderColor: tokens.borderStrong },
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        head: { backgroundColor: tokens.brand50, color: tokens.brand800, fontWeight: 700, fontSize: '0.875rem' },
        body: { fontSize: '0.9375rem' },
      },
    },
    MuiPaper: { defaultProps: { elevation: 0 } },
    MuiTooltip: { defaultProps: { arrow: true } },
  },
})
