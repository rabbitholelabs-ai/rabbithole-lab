// Build-time switches, read in one place. Each is fixed when the site is built, so a switched-off part leaves the
// bundle altogether.

/** `VITE_RH_AUTH=1` shows the sign-in design: the "Sign in" link in the top bar and the footer, and the /sign-in
    screen. It is off in production until authentication exists; /sign-in is then the not-found screen. */
export const AUTH_UI = import.meta.env.VITE_RH_AUTH === "1";
