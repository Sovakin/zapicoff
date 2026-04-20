import React from 'react';

import { MagazineHeader } from '../components/landing/MagazineHeader';
import { Hero } from '../components/landing/Hero';
import { Steps } from '../components/landing/Steps';
import { BentoShowcase } from '../components/landing/BentoShowcase';
import { TrackMorphDemo } from '../components/landing/TrackMorphDemo';
import { FAQ } from '../components/landing/FAQ';
import { LandingFooter } from '../components/landing/LandingFooter';
import { GrainOverlay } from '../components/landing/GrainOverlay';

export const LandingPage = () => (
  <>
    <MagazineHeader />
    <main>
      <Hero />
      <Steps />
      <BentoShowcase />
      <TrackMorphDemo />
      <FAQ />
    </main>
    <LandingFooter />
    <GrainOverlay />
  </>
);
