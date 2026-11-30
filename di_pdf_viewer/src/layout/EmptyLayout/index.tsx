import React from 'react';

interface EmptyLayoutProps {
  children: React.ReactNode;
}

const EmptyLayout: React.FC<EmptyLayoutProps> = ({ children }) => {
  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center bg-background">
      <main className="w-full">{children}</main>
    </div>
  );
};

export default EmptyLayout;
