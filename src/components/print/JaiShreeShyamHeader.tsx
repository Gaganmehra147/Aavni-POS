import React from 'react';

interface SwastikIconProps {
  className?: string;
}

/** Traditional upright Hindu Swastik SVG for universal print compatibility (no missing font glyphs). */
const SwastikIcon: React.FC<SwastikIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M12 3V21M3 12H21M12 3H21M21 12V21M12 21H3M3 12V3"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="7.5" cy="7.5" r="1.25" fill="currentColor" />
    <circle cx="16.5" cy="7.5" r="1.25" fill="currentColor" />
    <circle cx="16.5" cy="16.5" r="1.25" fill="currentColor" />
    <circle cx="7.5" cy="16.5" r="1.25" fill="currentColor" />
  </svg>
);

interface JaiShreeShyamHeaderProps {
  variant: 'thermal' | 'a4';
}

export const JaiShreeShyamHeader: React.FC<JaiShreeShyamHeaderProps> = ({ variant }) => {
  if (variant === 'thermal') {
    return (
      <div className="flex items-center justify-center gap-2 pb-1.5 mb-1.5 text-black">
        <SwastikIcon className="w-3.5 h-3.5 shrink-0 text-black" />
        <span className="text-[11px] font-bold tracking-[0.14em] uppercase whitespace-nowrap">
          JAI SHREE SHYAM
        </span>
        <SwastikIcon className="w-3.5 h-3.5 shrink-0 text-black" />
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center gap-3 pb-3 mb-4 border-b border-[#E9DFE2] text-[#681C32]">
      <SwastikIcon className="w-5 h-5 shrink-0 text-[#B45309]" />
      <span className="font-serif text-sm font-bold tracking-[0.22em] uppercase text-[#681C32]">
        JAI SHREE SHYAM
      </span>
      <SwastikIcon className="w-5 h-5 shrink-0 text-[#B45309]" />
    </div>
  );
};
