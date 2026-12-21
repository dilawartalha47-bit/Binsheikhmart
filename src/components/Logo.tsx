import { DEFAULT_LOGO } from '../lib/store';

type Props = { src: string | null; size?: number; className?: string };

/** Shows the uploaded logo, else the shop logo file, else a gold SVG mark. */
export default function Logo({ src, size = 52, className = '' }: Props) {
  const image = src || DEFAULT_LOGO;
  if (image) {
    return (
      <img
        src={image}
        alt="Shop logo"
        className={`logo-img ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={`logo-svg ${className}`}
      role="img"
      aria-label="Bin Sheikh logo"
    >
      <defs>
        <linearGradient id="bs-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f3dcab" />
          <stop offset="45%" stopColor="#d2ac68" />
          <stop offset="100%" stopColor="#9d7838" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="98" height="98" rx="22" fill="#0d0b08" stroke="url(#bs-gold)" strokeWidth="2" />
      <rect x="6" y="6" width="88" height="88" rx="18" fill="none" stroke="url(#bs-gold)" strokeOpacity="0.35" strokeWidth="1" />
      <g fill="url(#bs-gold)">
        {/* keffiyeh drape */}
        <path d="M29 63c-3-6-5-13-4-21 1-14 12-24 27-24 13 0 22 7 25 18l-4 3c-2-8-9-13-19-13-11 0-19 7-20 18 0 6 1 11 4 16z" />
        {/* agal bands */}
        <path d="M35 30c4-6 10-9 18-9 8 0 14 3 18 9l-3 3c-3-5-8-7-15-7-6 0-12 2-15 7z" opacity="0.85" />
        {/* face profile */}
        <path d="M57 27c9 1 15 8 15 17 0 5-1 9-3 12l3 4c1 2 0 4-2 5-1 0-2 1-2 2 0 5-4 9-10 9-5 0-9-3-10-8l-5-4c-4-4-6-10-5-16 1-11 8-19 19-21zm-1 7c-7 1-12 7-12 15 0 5 2 9 5 12l1 1c1 5 3 7 6 7 4 0 6-3 6-7l-1-3c-1-2 0-3 1-4l1-2c1-2 2-5 2-8 0-7-4-11-9-11z" />
        {/* beard */}
        <path d="M47 46c3 2 7 3 10 2 2 0 4-1 5-3 1 2 0 4-1 6-2 3-5 5-9 4-3-1-5-2-7-4z" opacity="0.9" />
        {/* shoulder drape */}
        <path d="M30 76c6-7 14-10 22-10 9 0 16 3 22 10-8 4-15 6-22 6s-14-2-22-6z" />
      </g>
    </svg>
  );
}
