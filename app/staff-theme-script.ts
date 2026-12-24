export const THEME_KEY = 'winds-staff-theme';

/** Runs before the page is drawn, so the chosen theme never flashes the other one first. */
export const STAFF_THEME_SCRIPT = `(function(){var t;try{t=localStorage.getItem('${THEME_KEY}')}catch(e){}if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';var h=document.documentElement;h.dataset.staff=t;h.classList.toggle('dark',t==='dark')})()`;
