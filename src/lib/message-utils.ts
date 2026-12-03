/** Parses expense and system event markers consistently with Flutter Message model. */
export function parseExpenseId(text: string): string | null {
  const trimmed = text.trim();
  const webMatch = trimmed.match(/^\[\[expense:([a-zA-Z0-9_-]+)\]\]/);
  if (webMatch) return webMatch[1];
  if (trimmed.startsWith("EXPENSE:")) {
    const id = trimmed.slice("EXPENSE:".length).trim().split(" ")[0];
    return id || null;
  }
  return null;
}

export function isSystemMessage(text: string): boolean {
  const trimmed = text.trim();
  return (
    trimmed.startsWith("SYSTEM:") ||
    trimmed.startsWith("EVENT:") ||
    trimmed.startsWith("[SYSTEM]") ||
    trimmed.includes(" joined the squad") ||
    trimmed.includes(" left the squad") ||
    trimmed.includes(" updated the plan details") ||
    trimmed.includes(" created the plan")
  );
}

export function getSystemDisplayText(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith("SYSTEM:")) return trimmed.slice(7).trim();
  if (trimmed.startsWith("EVENT:")) return trimmed.slice(6).trim();
  if (trimmed.startsWith("[SYSTEM]")) return trimmed.slice(8).trim();
  return trimmed;
}
