export interface VersionInfo {
  name: string;
  version: string;
}

export function formatVersion(info: VersionInfo): string {
  return `${JSON.stringify({ name: info.name, version: info.version })}\n`;
}
