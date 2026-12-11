import { useState } from 'react';
import { getNoteImageUrl } from '../../lib/noteLibrary';

interface NoteThumbnailProps {
  note: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<NoteThumbnailProps['size']>, string> = {
  xs: 'h-4 w-4 rounded-[3px]',
  sm: 'h-6 w-6 rounded-[4px]',
  md: 'h-11 w-11 rounded-[6px]',
  lg: 'h-14 w-14 rounded-[6px]',
};

export function NoteThumbnail({
  note,
  size = 'sm',
  className = '',
}: NoteThumbnailProps) {
  const [failed, setFailed] = useState(false);
  const src = getNoteImageUrl(note);

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden border border-black/20 bg-white ${SIZE_CLASSES[size]} ${className}`}
    >
      {failed ? (
        <span
          aria-hidden="true"
          className="font-mono-tabular text-[9px] font-bold uppercase text-black"
        >
          {note.trim().slice(0, 2).toUpperCase()}
        </span>
      ) : (
        <img
          src={src}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-contain p-[1px]"
        />
      )}
    </span>
  );
}
