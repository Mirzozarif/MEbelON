import { Redirect } from 'expo-router';
import React from 'react';

import { useApp } from '@/context/AppContext';

/** Entry gate: first launch goes to onboarding, later launches go to Home. */
export default function Index() {
  const { onboardingDone } = useApp();
  return <Redirect href={onboardingDone ? '/home' : '/onboarding'} />;
}
