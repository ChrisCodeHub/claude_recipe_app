import { createTheme } from '@mui/material/styles';

type Colour = { main: string; contrastText: string };

// Colours in the spec that Material UI has no names for
declare module '@mui/material/styles' {
  interface Palette {
    banner: Colour;
    tag: Colour;
    placeholder: Colour;
  }
  interface PaletteOptions {
    banner: Colour;
    tag: Colour;
    placeholder: Colour;
  }
}

declare module '@mui/material/AppBar' {
  interface AppBarPropsColorOverrides {
    banner: true;
  }
}

const HEADING_FONT = '"Gabarito Variable", sans-serif';
const BODY_FONT = '"Figtree Variable", sans-serif';
const heading = { fontFamily: HEADING_FONT, fontWeight: 600 };

const FULLY_ROUNDED = 999;
const LARGE_CORNERS = 24;

/** The app's look. Light or dark follows the device's setting. */
export const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'media' },
  colorSchemes: {
    light: {
      palette: {
        background: { default: '#fff4e3', paper: '#ffffff' },
        text: { primary: '#3b1a2a', secondary: '#74505f' },
        divider: '#e2c5a8',
        primary: { main: '#6d2142', contrastText: '#ffffff' },
        error: { main: '#b3261e', contrastText: '#ffffff' },
        banner: { main: '#eeb044', contrastText: '#3b1a2a' },
        tag: { main: '#fbe0b4', contrastText: '#5a3311' },
        placeholder: { main: '#f6cf8c', contrastText: '#6d3a12' },
      },
    },
    dark: {
      palette: {
        background: { default: '#25131c', paper: '#351e2a' },
        text: { primary: '#fdebd6', secondary: '#d5b3b9' },
        divider: '#65404f',
        primary: { main: '#f3b856', contrastText: '#331628' },
        error: { main: '#ffb4a9', contrastText: '#331628' },
        banner: { main: '#5a1c39', contrastText: '#fdebd6' },
        tag: { main: '#54303f', contrastText: '#fbdca9' },
        placeholder: { main: '#5c3a28', contrastText: '#f7ca82' },
      },
    },
  },
  shape: { borderRadius: 12 },
  // An outline in the accent colour around whatever has keyboard focus
  focusVisible: true,
  typography: {
    fontFamily: BODY_FONT,
    h1: heading,
    h2: heading,
    h3: heading,
    h4: heading,
    h5: heading,
    h6: heading,
    button: { fontWeight: 600, textTransform: 'none' },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { minHeight: 44, borderRadius: FULLY_ROUNDED },
        // The default outline is half transparent
        outlined: { borderColor: 'currentColor' },
      },
    },
    MuiCard: { styleOverrides: { root: { borderRadius: LARGE_CORNERS } } },
    MuiChip: {
      styleOverrides: {
        root: ({ theme }) => ({
          backgroundColor: theme.vars.palette.tag.main,
          color: theme.vars.palette.tag.contrastText,
        }),
      },
    },
    MuiDialog: { styleOverrides: { paper: { borderRadius: LARGE_CORNERS } } },
    MuiDialogActions: { styleOverrides: { root: { padding: 16 } } },
    MuiMenuItem: {
      styleOverrides: {
        // Twice, because the default is shorter on wide screens
        root: ({ theme }) => ({
          minHeight: 44,
          [theme.breakpoints.up('sm')]: { minHeight: 44 },
        }),
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: ({ theme }) => ({
          backgroundColor: theme.vars.palette.background.paper,
        }),
        // The default outline is too faint to see easily
        notchedOutline: ({ theme }) => ({
          borderColor: theme.vars.palette.text.secondary,
        }),
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '&:has(input[type="search"])': {
            '& .MuiOutlinedInput-root': { borderRadius: FULLY_ROUNDED },
            // Moved right by 10 pixels, to keep the label off the curved corner
            '& .MuiInputLabel-root': { left: 10 },
            '& .MuiOutlinedInput-input': { paddingLeft: 24 },
            '& .MuiOutlinedInput-notchedOutline': { paddingLeft: 18 },
          },
        },
      },
    },
    // Otherwise raised surfaces, such as dialogs, are paler in the dark
    MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
  },
});
