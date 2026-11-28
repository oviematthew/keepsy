// Keepsy mark: a stack of clips. Swap this if a different icon is chosen.
export default function Mark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <rect width="100" height="100" rx="22.5" fill="#1B2A2F" />
      <rect x="34" y="20" width="46" height="38" rx="7" fill="#C9A227" />
      <rect x="27" y="31" width="46" height="38" rx="7" fill="#7A2E5C" />
      <rect x="20" y="42" width="46" height="38" rx="7" fill="#D6E8E0" />
      <rect x="27" y="52" width="29" height="4" rx="2" fill="#1B2A2F" />
      <rect x="27" y="61" width="21" height="4" rx="2" fill="#1B2A2F" />
    </svg>
  );
}
