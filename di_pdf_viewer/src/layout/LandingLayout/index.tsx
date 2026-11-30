'use client';

import React from 'react';

import { LandingLayoutProps } from './types';
import Header from '../../components/Header';

const LandingLayout: React.FC<LandingLayoutProps> = ({ children }) => {
  return (
    <div className="h-screen w-screen overflow-hidden">
      <Header />
      <main className="h-full w-full pt-[60px]">{children}</main>
    </div>
  );
};

export default LandingLayout;
