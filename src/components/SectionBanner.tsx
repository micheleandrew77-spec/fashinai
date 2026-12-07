import React from 'react';

interface SectionBannerProps {
  title: string;
  subtitle: string;
  sectionKicker: string;
  imageSrc: string;
  imageAlt: string;
  actions?: React.ReactNode;
}

export const SectionBanner: React.FC<SectionBannerProps> = ({
  title,
  subtitle,
  sectionKicker,
  imageSrc,
  imageAlt,
  actions,
}) => {
  return (
    <section className="relative rounded-2xl overflow-hidden border border-white/15 bg-[#0B0F19] group">
      <div className="absolute inset-0">
        <img
          src={imageSrc}
          alt={imageAlt}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.02]"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#07090E]/95 via-[#07090E]/78 to-[#07090E]/35"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#07090E]/80 via-transparent to-transparent"
          aria-hidden="true"
        />
      </div>

      <div className="relative z-10 p-6 sm:p-8 min-h-[184px] flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-2xl space-y-2">
          <div className="text-xs font-mono tracking-wide text-cyan-300/90">
            {sectionKicker}
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-white tracking-tight text-balance">
            {title}
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
            {subtitle}
          </p>
        </div>

        {actions && (
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {actions}
          </div>
        )}
      </div>
    </section>
  );
};
