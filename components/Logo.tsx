/** Argos peacock-feather mark (approved design B).
 * Outer feather outline in oracle teal, inner feather in antique gold with
 * translucent teal fill, gold eye with deep-ink pupil, short stem. */
export function FeatherMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Argos peacock feather" focusable="false">
      {/* outer feather */}
      <path
        d="M32 3 C45 12 52 24 52 36 C52 48 43 57 32 57 C21 57 12 48 12 36 C12 24 19 12 32 3 Z"
        fill="rgba(45,212,191,0.10)"
        stroke="#2dd4bf"
        strokeWidth="2.4"
      />
      {/* inner feather */}
      <path
        d="M32 11 C41 18 46 27 46 36 C46 45 40 51 32 51 C24 51 18 45 18 36 C18 27 23 18 32 11 Z"
        fill="rgba(45,212,191,0.16)"
        stroke="#c9a227"
        strokeWidth="2"
      />
      {/* feather barbs */}
      <path d="M32 51 C28 44 24 40 19 37 M32 51 C36 44 40 40 45 37 M32 51 L32 44" stroke="#c9a227" strokeWidth="1.4" fill="none" opacity="0.75" />
      {/* eye */}
      <ellipse cx="32" cy="31" rx="9.5" ry="13" fill="#c9a227" />
      <ellipse cx="32" cy="31" rx="5.2" ry="8" fill="#2dd4bf" opacity="0.85" />
      <ellipse cx="32" cy="31" rx="2.8" ry="4.6" fill="#0b0e1a" />
      {/* stem */}
      <path d="M32 57 L32 62" stroke="#c9a227" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

/** Tight feather-eye crop for favicon/token icon contexts. */
export function FeatherEye({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Argos eye" focusable="false">
      <rect width="64" height="64" rx="14" fill="#0b0e1a" />
      <ellipse cx="32" cy="32" rx="17" ry="23" fill="none" stroke="#2dd4bf" strokeWidth="3" />
      <ellipse cx="32" cy="32" rx="12.5" ry="18" fill="#c9a227" />
      <ellipse cx="32" cy="32" rx="6.5" ry="10.5" fill="#2dd4bf" opacity="0.9" />
      <ellipse cx="32" cy="32" rx="3.4" ry="6" fill="#0b0e1a" />
    </svg>
  );
}
