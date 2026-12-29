const AVATAR_TONES = [
  "tone-blue",
  "tone-indigo",
  "tone-teal",
  "tone-amber",
  "tone-rose",
  "tone-violet",
];

export function getInitials(name) {
  if (!name || typeof name !== "string") return "?";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return parts
    .map((part) => part[0]?.toUpperCase() ?? "")
    .slice(0, 2)
    .join("");
}

export function getAvatarTone(name) {
  if (!name || typeof name !== "string") return AVATAR_TONES[0];
  let hash = 0;
  for (let index = 0; index < name.length; index += 1) {
    hash = (hash * 31 + name.charCodeAt(index)) >>> 0;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}
