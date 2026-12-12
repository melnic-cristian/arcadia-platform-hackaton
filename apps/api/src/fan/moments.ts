// The footage module owns "moments". It plugs its counter in here so Fan home never reads footage tables itself.
type Provider = (userId: string) => Promise<{ count: number; fromLabel: string } | null>;
let provider: Provider | null = null;

export function setMomentsProvider(p: Provider): void {
  provider = p;
}
export async function momentsFor(userId: string): Promise<{ count: number; fromLabel: string } | null> {
  if (!provider) return null;
  try {
    return await provider(userId);
  } catch {
    return null;
  }
}
