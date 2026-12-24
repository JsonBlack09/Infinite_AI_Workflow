type Contributions = {
  commands: { command: string; title: string; enablement?: string }[];
  menus: { commandPalette: { command: string }[] };
};

/** The chat menu can invoke only commands this extension contributes to the palette. */
export function paletteCommands({ commands, menus }: Contributions) {
  const visible = new Set(menus.commandPalette.map(item => item.command));
  return commands.filter(item => item.command.startsWith("octoaiInfinite.") && visible.has(item.command));
}
