/** Код опроса — 8 латинских букв и цифр. Принимает и код, и ссылку на опрос. */
export function extractCode(input: string): string | null {
  const v = input.trim();
  const fromUrl = /\/p\/([A-Za-z0-9]{8})(?:[/?#]|$)/.exec(v);
  if (fromUrl) return fromUrl[1];
  return /^[A-Za-z0-9]{8}$/.test(v) ? v : null;
}

export const pollUrl = (slug: string) => `${window.location.origin}/p/${slug}`;
