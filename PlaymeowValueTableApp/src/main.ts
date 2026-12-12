import { startLanguage } from './language';

// The app is imported only after the translations load: its modules translate their texts as they load.
startLanguage()
  .then(() => import('./bootstrap'))
  .catch(err => console.error(err));
