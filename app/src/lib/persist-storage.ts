import { AppState } from 'react-native';
import type { PersistStorage } from 'zustand/middleware';

import { createDeferredStorage } from '@/lib/deferred-storage';
import { kvStorage } from '@/lib/kv';

const deferred = createDeferredStorage(kvStorage);

// Write everything before Android may stop the app: leaving it (home, app switcher) always passes here.
AppState.addEventListener('change', (state) => {
  if (state !== 'active') deferred.flush();
});

/** Storage for every persisted store: changes are saved a moment later in one write, off the tap. */
export const persistStorage = <S,>() => deferred.storage as PersistStorage<S>;

/** Write pending changes now (before a reload or sign-out). */
export const flushStorage = deferred.flush;
