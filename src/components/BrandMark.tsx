export function BrandMark({
  className = 'w-8 h-8',
  strokeColor = '#C6A15B',
}: {
  className?: string;
  strokeColor?: string;
}) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M24 4L42 24L24 44L6 24L24 4Z"
        stroke={strokeColor}
        strokeWidth="1.25"
      />
      <path
        d="M24 11L35 24L24 37L13 24L24 11Z"
        stroke={strokeColor}
        strokeWidth="0.9"
        strokeOpacity="0.65"
      />
      <path
        d="M24 17C26.5 20.5 28.5 22.5 32 24C28.5 25.5 26.5 27.5 24 31C21.5 27.5 19.5 25.5 16 24C19.5 22.5 21.5 20.5 24 17Z"
        stroke={strokeColor}
        strokeWidth="1.15"
      />
    </svg>
  );
}
