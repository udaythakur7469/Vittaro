'use strict';
/* Vittaro runtime switches.
   mode "app"  = the real app: starts empty, real date, real encrypted storage.
   mode "demo" = the finalized sample-data demo, used only for design comparison tests. */
const APP_MODE=(function(){try{return new URLSearchParams(location.search).get('mode')==='demo'?'demo':'app'}catch(e){return 'app'}})();
const IS_DEMO=APP_MODE==='demo';
const VAULT_ITER=(typeof window!=='undefined'&&window.VITTARO_ITER)||600000;
const APP_VERSION='0.8.9';
const Native={biometric:false,platform:'web'}; /* the Android build replaces this with its bridge */
