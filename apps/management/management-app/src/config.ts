import { DEV_API_URL } from './dev';

/** Device builds talk to the shared production API, like the web app. Debug builds can override it in src/dev.ts. */
export const API_URL = __DEV__ && DEV_API_URL ? DEV_API_URL : 'https://api.callantis.ro/api';
