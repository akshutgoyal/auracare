export function AuraMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden>
      <rect width="40" height="40" rx="12" fill="url(#aura-admin-bg)" />
      <path d="M11 24.2c0-4.2 3.4-7.6 7.6-7.6" stroke="white" strokeWidth="2.6" strokeLinecap="round" opacity="0.55" />
      <path d="M11 29c0-7 5.7-12.7 12.7-12.7" stroke="white" strokeWidth="2.6" strokeLinecap="round" opacity="0.8" />
      <path d="M11 33.8c0-9.8 8-17.8 17.8-17.8" stroke="white" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="28.5" cy="16" r="2.2" fill="#F6F3FD" />
      <defs>
        <linearGradient id="aura-admin-bg" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8B7BD8" />
          <stop offset="1" stopColor="#6B5BBF" />
        </linearGradient>
      </defs>
    </svg>
  );
}
