'use client';

/**
 * SlidesViewer - Google Slides-style presentation viewer
 * 
 * Displays pitch decks and presentations with GSlides branding.
 * Includes keyboard navigation, fullscreen presentation mode, and export.
 */

import { useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, Download, ExternalLink, Maximize, Presentation } from 'lucide-react';
import type { SlideContent } from '@/types/artifacts';

interface SlidesViewerProps {
  content: SlideContent;
  onContentChange?: (content: SlideContent) => void;
  readOnly?: boolean;
}

export function SlidesViewer({ content, onContentChange, readOnly = false }: SlidesViewerProps) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPresenting, setIsPresenting] = useState(false);
  const slides = content?.slides || [];

  // Reset when content changes
  useEffect(() => {
    setCurrentSlide(0);
  }, [content]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (slides.length === 0) return;

      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        goToSlide(Math.min(currentSlide + 1, slides.length - 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goToSlide(Math.max(currentSlide - 1, 0));
      } else if (e.key === 'Home') {
        e.preventDefault();
        goToSlide(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        goToSlide(slides.length - 1);
      } else if (e.key === 'Escape' && isPresenting) {
        setIsPresenting(false);
      } else if (e.key === 'f' || e.key === 'F') {
        setIsPresenting(!isPresenting);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [slides, currentSlide, isPresenting]);

  const goToSlide = useCallback((index: number) => {
    if (!slides.length) return;
    setCurrentSlide(Math.max(0, Math.min(index, slides.length - 1)));
  }, [slides]);

  if (slides.length === 0) {
    return (
      <div className="flex flex-col h-full bg-paper">
        <div className="flex-1 flex items-center justify-center p-8">
          <div className="text-center">
            <div className="w-20 h-20 mx-auto mb-6 bg-brand-heat/10 rounded-2xl flex items-center justify-center">
              <Presentation className="w-10 h-10 text-brand-heat" />
            </div>
            <h3 className="text-xl font-semibold text-graphite mb-2">
              Create a Presentation
            </h3>
            <p className="text-brand-gray-medium text-sm max-w-md mb-6">
              Ask the AI to create a pitch deck, investor update, or any presentation.
              Try: &quot;Create a 10-slide pitch deck for our Series A&quot;
            </p>
            <div className="flex justify-center gap-2 text-xs text-brand-gray-light">
              <span className="px-2 py-1 bg-white rounded border border-divider">F to present</span>
              <span className="px-2 py-1 bg-white rounded border border-divider">Arrow keys to navigate</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const slide = slides[currentSlide];

  // Fullscreen presentation mode
  if (isPresenting) {
    return (
      <div className="fixed inset-0 z-50 bg-black flex items-center justify-center">
        <div className="relative w-full h-full flex items-center justify-center p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentSlide}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              transition={{ duration: 0.2 }}
              className="max-w-6xl w-full aspect-[16/9] bg-white rounded-lg shadow-2xl overflow-hidden"
            >
              {renderSlide(slide)}
            </motion.div>
          </AnimatePresence>

          {/* Controls overlay */}
          <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-4 bg-black/50 backdrop-blur-sm px-6 py-3 rounded-full">
            <button
              onClick={() => goToSlide(currentSlide - 1)}
              disabled={currentSlide === 0}
              className="p-2 text-white disabled:opacity-30 hover:bg-white/10 rounded-full transition-colors"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <span className="text-white text-sm font-medium min-w-[80px] text-center">
              {currentSlide + 1} / {slides.length}
            </span>
            <button
              onClick={() => goToSlide(currentSlide + 1)}
              disabled={currentSlide === slides.length - 1}
              className="p-2 text-white disabled:opacity-30 hover:bg-white/10 rounded-full transition-colors"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </div>

          <button
            onClick={() => setIsPresenting(false)}
            className="absolute top-8 right-8 text-white/70 hover:text-white text-sm px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
          >
            Press ESC to exit
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-paper">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-3 bg-white border-b border-divider">
        <div className="flex items-center gap-3">
          <Presentation className="w-5 h-5 text-brand-heat" />
          <div>
            <h3 className="font-semibold text-graphite text-sm">
              {content.title || 'Untitled Presentation'}
            </h3>
            <p className="text-[10px] text-brand-gray-light">
              {slides.length} slides • Press F to present
              {content.sourceMode === 'demo_seed' ? ' • Demo Mode' : ''}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {content.googleSlidesUrl && (
            <a
              href={content.googleSlidesUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-brand-heat text-white hover:bg-brand-heat-light rounded-lg transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open in Google Slides
            </a>
          )}
          <button
            onClick={() => setIsPresenting(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-graphite text-white hover:bg-graphite-light rounded-lg transition-colors"
          >
            <Maximize className="w-3.5 h-3.5" />
            Present
          </button>
        </div>
      </div>

      {/* Slide Display */}
      <div className="flex-1 flex items-center justify-center p-6 overflow-hidden">
        <div className="relative w-full max-w-5xl">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentSlide}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.15 }}
              className="w-full aspect-[16/9] bg-white rounded-xl shadow-lg overflow-hidden border border-divider"
            >
              {renderSlide(slide)}
            </motion.div>
          </AnimatePresence>

          {/* Navigation arrows */}
          <button
            onClick={() => goToSlide(currentSlide - 1)}
            disabled={currentSlide === 0}
            className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-4 p-2 rounded-full bg-white shadow-md text-brand-gray-medium disabled:opacity-30 disabled:cursor-not-allowed hover:text-brand-heat transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            onClick={() => goToSlide(currentSlide + 1)}
            disabled={currentSlide === slides.length - 1}
            className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-4 p-2 rounded-full bg-white shadow-md text-brand-gray-medium disabled:opacity-30 disabled:cursor-not-allowed hover:text-brand-heat transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="bg-white border-t border-divider px-6 py-4">
        <div className="flex items-center justify-between max-w-5xl mx-auto">
          <span className="text-sm font-medium text-graphite min-w-[60px]">
            {currentSlide + 1} / {slides.length}
          </span>

          {/* Slide dots */}
          <div className="flex gap-1.5 flex-wrap justify-center max-w-md">
            {slides.map((_, index) => (
              <button
                key={index}
                onClick={() => goToSlide(index)}
                className={`w-2 h-2 rounded-full transition-all ${
                  index === currentSlide 
                    ? 'bg-brand-heat w-4' 
                    : 'bg-brand-gray-muted hover:bg-brand-gray-light'
                }`}
              />
            ))}
          </div>

          <button
            onClick={() => console.log('Export to PPTX')}
            className="p-2 text-brand-gray-medium hover:text-brand-heat hover:bg-brand-gray-bg rounded-lg transition-colors"
            title="Download PPTX"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Thumbnails */}
      {content.sources && content.sources.length > 0 && (
        <div className="px-6 py-2 border-t border-divider bg-white">
          <p className="text-[10px] font-semibold text-brand-gray-medium uppercase tracking-wider mb-1">
            Sources
          </p>
          <div className="flex gap-2 overflow-x-auto">
            {content.sources.map((source, index) => (
              <a
                key={source.id}
                href={source.url}
                target={source.url ? '_blank' : undefined}
                rel={source.url ? 'noopener noreferrer' : undefined}
                className="flex-shrink-0 max-w-56 truncate px-2 py-1 rounded bg-brand-gray-bg text-[11px] text-brand-gray-medium hover:text-brand-heat"
                title={source.excerpt || source.title}
              >
                [{index + 1}] {source.title}
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Thumbnails */}
      <div className="flex gap-2 px-6 py-3 border-t border-divider bg-paper overflow-x-auto">
        {slides.map((s, index) => (
          <button
            key={index}
            onClick={() => goToSlide(index)}
            className={`flex-shrink-0 w-24 h-14 rounded border-2 overflow-hidden transition-colors ${
              index === currentSlide
                ? 'border-brand-heat'
                : 'border-transparent hover:border-brand-gray-light'
            }`}
          >
            <div className={`w-full h-full text-[6px] p-1 ${
              s.layout === 'title' ? 'bg-brand-heat text-white' : 'bg-white text-graphite'
            }`}>
              <div className="font-bold truncate">{s.title}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

// Helper function to render slide based on layout
function renderSlide(slide: any) {
  switch (slide.layout) {
    case 'title':
      return (
        <div className="h-full flex flex-col items-center justify-center p-12 bg-gradient-to-br from-brand-heat to-brand-heat-light text-white">
          <h1 className="text-4xl font-bold text-center mb-4">{slide.title}</h1>
          {slide.subtitle && (
            <p className="text-xl text-white/80 text-center">{slide.subtitle}</p>
          )}
        </div>
      );

    case 'bullets':
      return (
        <div className="h-full flex flex-col p-12 bg-white">
          <h2 className="text-2xl font-bold text-graphite mb-6">{slide.title}</h2>
          {slide.needsInput && (
            <div className="mb-4 inline-flex w-fit px-2 py-1 rounded bg-amber-100 text-amber-700 text-xs font-medium">
              Needs founder input
            </div>
          )}
          <ul className="space-y-4 flex-1">
            {slide.bullets?.map((bullet: string, index: number) => (
              <li key={index} className="flex items-start gap-3 text-lg text-graphite">
                <span className="w-2 h-2 bg-brand-heat rounded-full mt-2.5 flex-shrink-0" />
                {bullet}
              </li>
            ))}
          </ul>
        </div>
      );

    case 'image':
      return (
        <div className="h-full flex flex-col p-8 bg-white">
          <h2 className="text-2xl font-bold text-graphite mb-4">{slide.title}</h2>
          <div className="flex-1 flex items-center justify-center bg-paper rounded-lg">
            {slide.imageUrl ? (
              <img src={slide.imageUrl} alt={slide.title} className="max-h-full object-contain" />
            ) : (
              <div className="text-brand-gray-light">Image placeholder</div>
            )}
          </div>
        </div>
      );

    case 'two-column':
      return (
        <div className="h-full flex flex-col p-8 bg-white">
          <h2 className="text-2xl font-bold text-graphite mb-6">{slide.title}</h2>
          {slide.needsInput && (
            <div className="mb-4 inline-flex w-fit px-2 py-1 rounded bg-amber-100 text-amber-700 text-xs font-medium">
              Needs founder input
            </div>
          )}
          <div className="flex-1 grid grid-cols-2 gap-6">
            <div className="bg-paper rounded-lg p-4">
              <ul className="space-y-2">
                {slide.bullets?.slice(0, Math.ceil((slide.bullets?.length || 0) / 2)).map((bullet: string, index: number) => (
                  <li key={index} className="flex items-start gap-2 text-sm text-graphite">
                    <span className="w-1.5 h-1.5 bg-brand-heat rounded-full mt-1.5 flex-shrink-0" />
                    {bullet}
                  </li>
                ))}
              </ul>
            </div>
            <div className="bg-paper rounded-lg p-4">
              <ul className="space-y-2">
                {slide.bullets?.slice(Math.ceil((slide.bullets?.length || 0) / 2)).map((bullet: string, index: number) => (
                  <li key={index} className="flex items-start gap-2 text-sm text-graphite">
                    <span className="w-1.5 h-1.5 bg-brand-heat rounded-full mt-1.5 flex-shrink-0" />
                    {bullet}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      );

    default:
      return (
        <div className="h-full flex flex-col items-center justify-center p-8 bg-white text-brand-gray-medium">
          {slide.title}
        </div>
      );
  }
}
