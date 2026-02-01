'use client';

import { useState } from 'react';
import Image from 'next/image';
import { X, FileText, Table, Mail, FileEdit, Star } from 'lucide-react';
import type { Artifact } from '@/types/artifacts';

interface ArtifactTabsProps {
  artifacts: Artifact[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onClose: (id: string) => void;
  starredId?: string | null;
  onToggleStar?: (id: string) => void;
}

// Format-specific styling with Google product images
const FORMAT_STYLES: Record<string, { bg: string; activeBg: string; text: string; icon: React.ReactNode; image?: string; label: string }> = {
  doc: {
    bg: 'bg-blue-50',
    activeBg: 'bg-blue-100 border-blue-300',
    text: 'text-blue-700',
    icon: <FileText className="w-3.5 h-3.5" />,
    label: 'Doc',
  },
  slides: {
    bg: 'bg-orange-50',
    activeBg: 'bg-orange-100 border-orange-300',
    text: 'text-orange-700',
    icon: null,
    image: '/GSlides.png',
    label: 'Slides',
  },
  sheet: {
    bg: 'bg-green-50',
    activeBg: 'bg-green-100 border-green-300',
    text: 'text-green-700',
    icon: null,
    image: '/GSheets.png',
    label: 'Sheet',
  },
  email: {
    bg: 'bg-purple-50',
    activeBg: 'bg-purple-100 border-purple-300',
    text: 'text-purple-700',
    icon: null,
    image: '/GMail.png',
    label: 'Email',
  },
  form: {
    bg: 'bg-indigo-50',
    activeBg: 'bg-indigo-100 border-indigo-300',
    text: 'text-indigo-700',
    icon: <FileEdit className="w-3.5 h-3.5" />,
    label: 'Form',
  },
  table: {
    bg: 'bg-cyan-50',
    activeBg: 'bg-cyan-100 border-cyan-300',
    text: 'text-cyan-700',
    icon: <Table className="w-3.5 h-3.5" />,
    label: 'Table',
  },
  drive: {
    bg: 'bg-yellow-50',
    activeBg: 'bg-yellow-100 border-yellow-300',
    text: 'text-yellow-700',
    icon: null,
    image: '/GDrive.png',
    label: 'Drive',
  },
};

export function ArtifactTabs({ 
  artifacts, 
  activeId, 
  onSelect, 
  onClose,
  starredId,
  onToggleStar,
}: ArtifactTabsProps) {
  const [hoveredTab, setHoveredTab] = useState<string | null>(null);

  if (artifacts.length === 0) return null;

  return (
    <div className="flex items-end gap-1 px-3 pt-2 bg-brand-gray-bg border-b border-divider overflow-x-auto">
      {artifacts.map((artifact) => {
        const isActive = activeId === artifact.id;
        const isStarred = starredId === artifact.id;
        const styles = FORMAT_STYLES[artifact.type] || {
          bg: 'bg-gray-50',
          activeBg: 'bg-gray-100 border-gray-300',
          text: 'text-gray-700',
          icon: <FileText className="w-3.5 h-3.5" />,
          label: 'File',
        };

        return (
          <div
            key={artifact.id}
            onClick={() => onSelect(artifact.id)}
            onMouseEnter={() => setHoveredTab(artifact.id)}
            onMouseLeave={() => setHoveredTab(null)}
            className={`
              group relative flex items-center gap-2 px-3 py-2 rounded-t-lg border-t border-l border-r cursor-pointer
              transition-all duration-150 min-w-[120px] max-w-[200px]
              ${isActive 
                ? `${styles.activeBg} ${styles.text} border-b-white -mb-px z-10` 
                : `${styles.bg} ${styles.text} border-transparent hover:border-gray-200 opacity-80 hover:opacity-100`
              }
            `}
          >
            {/* Icon or Image */}
            <span className={`flex-shrink-0 ${isActive ? '' : 'opacity-60'}`}>
              {styles.image ? (
                <Image src={styles.image} alt={styles.label} width={16} height={16} className="object-contain" />
              ) : (
                styles.icon
              )}
            </span>

            {/* Title */}
            <span className="text-xs font-medium truncate flex-1">
              {artifact.title}
            </span>

            {/* Star indicator for drive */}
            {artifact.type === 'drive' && isStarred && (
              <Star className="w-3 h-3 fill-yellow-500 text-yellow-500" />
            )}

            {/* Close button - appears on hover */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                onClose(artifact.id);
              }}
              className={`
                p-0.5 rounded transition-all
                ${hoveredTab === artifact.id || isActive 
                  ? 'opacity-100 hover:bg-black/10' 
                  : 'opacity-0'
                }
              `}
              title="Close"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
