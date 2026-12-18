/** Plain responsive image (replaces next/image). `fill` covers the positioned parent like Next's prop. */
import type { ImgHTMLAttributes } from 'react';
import { clsx } from 'clsx';

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & { src?: string | null; fill?: boolean; priority?: boolean; sizes?: string };

export default function Img({ src, fill, priority, className, alt = '', ...rest }: Props) {
  if (!src) return <div className={clsx('bg-stone-100', fill && 'absolute inset-0', className)} aria-hidden />;
  return (
    <img
      src={src}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      className={clsx(fill && 'absolute inset-0 h-full w-full', className)}
      {...rest}
    />
  );
}
