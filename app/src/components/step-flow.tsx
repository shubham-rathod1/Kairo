import { router, type Href } from 'expo-router';
import { createContext, useContext } from 'react';
import { Alert } from 'react-native';

import { useGame } from '@/store/game';

/** True when an onboarding step is opened from Edit my plan instead of first-run onboarding. */
export const StepEditContext = createContext(false);

export const useStepEditing = () => useContext(StepEditContext);

/**
 * What a step does after the user answers: in onboarding go to the next step; in Edit my plan save the
 * edited answers (the plan is rebuilt, XP and history stay) and go back to the section list.
 */
export function useStepNext() {
  const editing = useStepEditing();
  const save = useGame((s) => s.savePlanEdit);
  return async (next: Href) => {
    if (!editing) {
      router.push(next);
      return;
    }
    const res = await save();
    if (res.ok) router.back();
    else Alert.alert('Could not save', res.error);
  };
}
