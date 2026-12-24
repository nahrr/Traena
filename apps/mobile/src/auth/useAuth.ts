import { create } from 'zustand';

import { queryClient } from '@/api/queryClient';
import { trainingLoaded, useTraining } from '@/training/useTraining';

import { tokenSource } from './tokenSource';

interface AuthState {
  status: 'loading' | 'signedOut' | 'signedIn';
  restore(): Promise<void>;
  signIn(): Promise<void>;
  signOut(): Promise<void>;
}

export const useAuth = create<AuthState>((set) => ({
  status: 'loading',
  async restore() {
    // The screens and the owner check below need the saved workout to be loaded first.
    const [signedIn] = await Promise.all([tokenSource.isSignedIn().catch(() => false), trainingLoaded]);
    set({ status: signedIn ? 'signedIn' : 'signedOut' });
  },
  async signIn() {
    const subject = await tokenSource.signIn();
    if (!subject) {
      return;
    }
    // After an expired login someone else may sign in. They must not get or upload the previous user's data.
    if (useTraining.getState().owner !== subject) {
      useTraining.getState().reset(subject);
      queryClient.clear();
    }
    set({ status: 'signedIn' });
  },
  async signOut() {
    await tokenSource.signOut();
    set({ status: 'signedOut' });
    useTraining.getState().reset(null);
    queryClient.clear();
  },
}));
