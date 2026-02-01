'use client';

/**
 * GSlidesViewer - Google Slides-style presentation viewer
 * 
 * Displays slides as images with navigation controls.
 * Based on PPTXSlideViewer from ai-financial-analyst, rebranded for GSlides.
 */

import { useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, Download, Presentation } from 'lucide-react';

export interface GSlidesContent {
  slides: Array<{
    title?: string;
    content?: string;
    bullets?: string[];
    imageUrl?: string;
    layout: 'title' | 'bullets' | 'image' | 'two-column' | 'blank';
  }>;
  title?: string;
  theme?: 'light' | 'dark' | 'brand';
  exportedToGoogle?: boolean;
  googleSlidesUrl?: string;
}

interface GSlidesViewerProps {
  content: GSlidesContent;
  onContentChange?: (content: GSlidesContent) => void;
  readOnly?: boolean;
}

export function GSlidesViewer({ content, onContentChange, readOnly = false }: GSlidesViewerProps) {
  const slides = content?.slides || [];
  const [currentSlide, setCurrentSlide] = useState(0);
  const [imageLoadError, setImageLoadError] = useState<Record<number, boolean>>({});
  const [isPresenting, setIsPresenting] = useState(false);

  // Reset when slides change
  useEffect(() => {
    setCurrentSlide(0);
    setImageLoadError({});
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

  const nextSlide = useCallback(() => {
    goToSlide(currentSlide + 1);
  }, [currentSlide, goToSlide]);

  const prevSlide = useCallback(() => {
    goToSlide(currentSlide - 1);
  }, [currentSlide, goToSlide]);

  // Empty state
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
              Try: &quot;Create a 10-slide pitch deck for our Series A" 
            </p>
            <div className="flex justify-center gap-2 text-xs text-brand-gray-light">
              <span className="px-2 py-1 bg-white rounded border border-divider">Ctrl+F to present</span>
              <span className="px-2 py-1 bg-white rounded border border-divider">Arrow keys to navigate</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const currentSlideData = slides[currentSlide];
  const hasImage = !!currentSlideData?.imageUrl;

  // Fullscreen presentation mode
  if (isPresenting) {
    return (
      <div className="fixed inset-0 z-50 bg-black flex items-center justify-center">
        <div className="relative w-full h-full flex items-center justify-center p-8">
          {/* Slide content */}
          <AnimatePresence mode="wait">
            <motion.div
              key={currentSlide}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              transition={{ duration: 0.2 }}
              className="max-w-6xl w-full aspect-[16/9] bg-white rounded-lg shadow-2xl overflow-hidden"
            >
              {renderSlideContent(currentSlideData, imageLoadError[currentSlide], () => 
                setImageLoadError(prev => ({ ...prev, [currentSlide]: true }))
              )}
            </motion.div>
          </AnimatePresence>

          {/* Controls overlay */}
          <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-4 bg-black/50 backdrop-blur-sm px-6 py-3 rounded-full">
            <button
              onClick={prevSlide}
              disabled={currentSlide === 0}
              className="p-2 text-white disabled:opacity-30 hover:bg-white/10 rounded-full transition-colors"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <span className="text-white text-sm font-medium min-w-[80px] text-center">
              {currentSlide + 1} / {slides.length}
            </span>
            <button
              onClick={nextSlide}
              disabled={currentSlide === slides.length - 1}
              className="p-2 text-white disabled:opacity-30 hover:bg-white/10 rounded-full transition-colors"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </div>

          {/* Exit button */}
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
              Open in Google Slides
            </a>
          )}
          <button
            onClick={() => setIsPresenting(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-graphite text-white hover:bg-graphite-light rounded-lg transition-colors"
          >
            <Presentation className="w-3.5 h-3.5" />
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
              {renderSlideContent(currentSlideData, imageLoadError[currentSlide], () => 
                setImageLoadError(prev => ({ ...prev, [currentSlide]: true }))
              )}
            </motion.div>
          </AnimatePresence>

          {/* Navigation arrows (on sides of slide) */}
          <button
            onClick={prevSlide}
            disabled={currentSlide === 0}
            className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-4 p-2 rounded-full bg-white shadow-md text-brand-gray-medium disabled:opacity-30 disabled:cursor-not-allowed hover:text-brand-heat transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            onClick={nextSlide}
            disabled={currentSlide === slides.length - 1}
            className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-4 p-2 rounded-full bg-white shadow-md text-brand-gray-medium disabled:opacity-30 disabled:cursor-not-allowed hover:text-brand-heat transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Navigation Controls */}
      <div className="bg-white border-t border-divider px-6 py-4">
        <div className="flex items-center justify-between max-w-5xl mx-auto">
          {/* Slide counter */}
          <span className="text-sm font-medium text-graphite min-w-[60px]">
            {currentSlide + 1} / {slides.length}
          </span>

          {/* Slide dots */}
          <div className="flex gap-1.5 flex-wrap justify-center max-w-md">
            {slides.length <= 20 ? (
              slides.map((_, index) => (
                <button
                  key={index}
                  onClick={() => goToSlide(index)}
                  className={`w-2 h-2 rounded-full transition-all ${
                    index === currentSlide 
                      ? 'bg-brand-heat w-4' 
                      : 'bg-brand-gray-muted hover:bg-brand-gray-light'
                  }`}
                  title={`Slide ${index + 1}`}
                />
              ))
            ) : (
              // Compact view for many slides
              <>
                {slides.slice(0, 10).map((_, index) => (
                  <button
                    key={index}
                    onClick={() => goToSlide(index)}
                    className={`w-2 h-2 rounded-full transition-all ${
                      index === currentSlide ? 'bg-brand-heat w-4' : 'bg-brand-gray-muted'
                    }`}
                  />
                ))}
                <span className="text-brand-gray-light text-xs px-1">...</span>
                <button
                  onClick={() => goToSlide(slides.length - 1)}
                  className={`w-2 h-2 rounded-full transition-all ${
                    currentSlide === slides.length - 1 ? 'bg-brand-heat w-4' : 'bg-brand-gray-muted'
                  }`}
                />
              </>
            )}
          </div>

          {/* Download/Export */}
          <div className="flex items-center gap-2 min-w-[60px] justify-end">
            <button
              onClick={() => {
                // Export to PPTX functionality would go here
                console.log('Export to PPTX');
              }}
              className="p-2 text-brand-gray-medium hover:text-brand-heat hover:bg-brand-gray-bg rounded-lg transition-colors"
              title="Download PPTX"
            >
              <Download className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Helper to render slide content based on layout
function renderSlideContent(
  slide: GSlidesContent['slides'][0], 
  hasError: boolean, 
  onError: () => void
) {
  if (hasError) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-paper">
        <div className="text-center">
          <div className="text-brand-gray-light text-4xl mb-2">⚠️</div>
          <p className="text-brand-gray-medium text-sm">Failed to load slide</p>
        </div>
      </div>
    );
  }

  // If there's an image URL, show the image
  if (slide.imageUrl) {
    return (
      <img
        src={slide.imageUrl}
        alt={slide.title || `Slide`}
        className="w-full h-full object-contain bg-white"
        onError={onError}
      />
    );
  }

  // Otherwise render based on layout type
  switch (slide.layout) {
    case 'title':
      return (
        <div className="w-full h-full flex flex-col items-center justify-center p-16 bg-white">
          <h1 className="text-4xl font-bold text-graphite text-center mb-4">
            {slide.title}
          </h1>
          {slide.content && (
            <p className="text-xl text-brand-gray-medium text-center">
              {slide.content}
            </p>
          )}
        </div>
      );

    case 'bullets':
      return (
        <div className="w-full h-full p-12 bg-white">
          <h2 className="text-2xl font-semibold text-graphite mb-8">
            {slide.title}
          </h2>
          <ul className="space-y-4">
            {slide.bullets?.map((bullet, i) => (
              <li key={i} className="flex items-start gap-3 text-lg text-graphite">
                <span className="w-2 h-2 rounded-full bg-brand-heat mt-2 flex-shrink-0" />
                <span>{bullet}</span>
              </li>
            ))}
          </ul>
        </div>
      );

    case 'two-column':
      return (
        <div className="w-full h-full p-12 bg-white">
          <h2 className="text-2xl font-semibold text-graphite mb-8">
            {slide.title}
          </h2>
          <div className="grid grid-cols-2 gap-8">
            <div>
              {slide.bullets?.slice(0, Math.ceil(slide.bullets.length / 2)).map((bullet, i) => (
                <div key={i} className="flex items-start gap-3 mb-4 text-graphite">
                  <span className="w-2 h-2 rounded-full bg-brand-heat mt-2 flex-shrink-0" />
                  <span>{bullet}</span>
                </div>
              ))}
            </div>
            <div>
              {slide.bullets?.slice(Math.ceil(slide.bullets.length / 2)).map((bullet, i) => (
                <div key={i} className="flex items-start gap-3 mb-4 text-graphite">
                  <span className="w-2 h-2 rounded-full bg-brand-heat mt-2 flex-shrink-0" />
                  <span>{bullet}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      );

    default:
      return (
        <div className="w-full h-full flex items-center justify-center bg-white">
          <p className="text-brand-gray-medium">Slide {slide.layout}</p>
        </div>
      );
  }
}
