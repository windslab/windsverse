export const THEME_KEY = 'winds-staff-theme';
/** 'new' once this device last showed the new look; anything else is the classic one. */
export const LOOK_KEY = 'winds-staff-look';

/** Runs before the page is drawn, so the chosen look never flashes the other one first. */
export const STAFF_THEME_SCRIPT = `(function(){var t,l;try{t=localStorage.getItem('${THEME_KEY}');l=localStorage.getItem('${LOOK_KEY}')}catch(e){}if(l!=='new')return;if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';var h=document.documentElement;h.dataset.staff=t;h.classList.toggle('dark',t==='dark')})()`;
