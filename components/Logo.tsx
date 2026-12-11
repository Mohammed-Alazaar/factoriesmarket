export function CrateMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect x="10" y="8" width="14" height="48" fill="#123A63" />
      <rect x="27" y="8" width="27" height="14" fill="#123A63" />
      <rect x="27" y="25" width="17" height="14" fill="#123A63" />
      <rect x="40" y="42" width="14" height="14" fill="#E07B1F" />
    </svg>
  );
}
