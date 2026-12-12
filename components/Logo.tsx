/**
 * Tawreedy mark: a globe with a T riding a latitude line and an orange shipping line beneath.
 * Every copy uses the same clip geometry, so a shared id is safe.
 */
export function BrandMark({ size = 40, inverse = false }: { size?: number; inverse?: boolean }) {
  const disc = inverse ? "#FFFFFF" : "#123A63";
  const ink = inverse ? "#123A63" : "#FFFFFF";
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <clipPath id="tw-globe"><circle cx="32" cy="32" r="28" /></clipPath>
      </defs>
      <circle cx="32" cy="32" r="28" fill={disc} />
      <g clipPath="url(#tw-globe)">
        <path d="M2 25Q32 13 62 25V34Q32 22 2 34Z" fill={ink} />
        <rect x="27" y="22" width="10" height="44" fill={ink} />
        <path d="M2 47Q32 37 62 47V51Q32 41 2 51Z" fill="#E07B1F" />
      </g>
    </svg>
  );
}

/** Kept for older imports. */
export const CrateMark = BrandMark;
