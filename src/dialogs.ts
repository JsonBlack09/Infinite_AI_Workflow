export type ExportChoice = { section: string; label: string; description?: string; custom?: boolean };
export type DialogRequest =
  | { kind: "export"; items: ExportChoice[] }
  | { kind: "unlock" }
  | { kind: "parts"; count: number; title: string };

export type DialogAnswer =
  | { kind: "export"; selected: number[]; format: "json" | "encrypted"; password?: string }
  | { kind: "unlock"; password: string }
  | { kind: "parts"; all: boolean };

export type AskDialog = (request: DialogRequest) => Promise<DialogAnswer | undefined>;
