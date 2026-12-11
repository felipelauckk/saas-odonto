/** Iniciais para o avatar: primeira e última palavra, sem "Dr.", "Dra." e sem "da/de/do". */
export function initials(name: string): string {
  const words = name.split(/\s+/).filter((w) => w && !/^dra?\.?$/i.test(w) && !/^(da|de|do|das|dos|e)$/i.test(w));
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? words[words.length - 1]![0]! : "";
  return (first + last).toUpperCase();
}

const AVATAR_TINTS = [
  "bg-tint-sky text-tint-sky-foreground",
  "bg-tint-mint text-tint-mint-foreground",
  "bg-tint-lilac text-tint-lilac-foreground",
  "bg-tint-peach text-tint-peach-foreground",
  "bg-tint-rose text-tint-rose-foreground",
] as const;

/** Cor do avatar: sempre a mesma para o mesmo id (tons pastel, só decoração). */
export function avatarTint(id: string): string {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_TINTS[h % AVATAR_TINTS.length]!;
}
