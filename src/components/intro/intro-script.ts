export const INTRO_KEY = "cliche-intro-seen";
// Runs before paint so the intro never flashes once it has played in this visit (tab session).
export const introScript = `try{if(/[?&]nointro/.test(location.search))sessionStorage.setItem("${INTRO_KEY}","1");if(sessionStorage.getItem("${INTRO_KEY}"))document.documentElement.dataset.intro="seen"}catch(e){}`;

export const THEME_KEY = "cliche-theme";
// Applies the saved theme (or the system one) before paint, so there is no light flash.
export const themeScript = `try{var t=localStorage.getItem("${THEME_KEY}");if(!t)t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}`;
