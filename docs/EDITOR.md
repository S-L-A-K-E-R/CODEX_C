# C editor

Enter and Tab use a four-space indent. Tab accepts the selected suggestion while the list is open. Escape dismisses it. Ctrl+Space explicitly opens the list. Add standard functions by header in `src/editor/library.ts`. The header is a reminder, never inserted into student files. The scanf snippet starts with a single integer conversion. Change both the format and the destination for other types and check its return value.

Use the paintbrush beside the file tabs to override token colors. Function calls follow the site accent until overridden. Reset restores this link. Preferences stay in local storage and reconfigure CodeMirror without replacing the document or undo history.

Import reads one standalone VS Code color theme JSON or JSONC locally (up to 1 MiB). It maps editor background and foreground, common TextMate scopes, then semantic colors to the nearest C token class. Only RGB and RRGGBB hex values are used. Includes, extensions, font styles, alpha and workbench settings are ignored. Adjust individual swatches for contrast after importing a partial theme.
