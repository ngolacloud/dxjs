# @dxjs/terminal

A resilient, CSP-safe line-oriented web terminal. Output rides a
`@dxjs/transport` LiveSource, so it inherits the SSE layer's reconnect / backoff /
resume — when the connection drops and a resume-aware server replays missed
events, the terminal catches up without losing or duplicating output.

```ts
import { createLiveSource } from "@dxjs/transport";
import { createTerminal } from "@dxjs/terminal";

const source = createLiveSource("/pty/events");          // resilient SSE
const term = createTerminal({
  source, topic: "output",
  onInput: (data) => fetch("/pty/stdin", { method: "POST", body: data }),
});
render(term.view(), host);     // <pre> output (escaped) + command input
```

Rendering is a `<pre>` through the safe `textContent` sink (output is escaped — no
XSS) and input is a plain `<input>` with an `@keydown` listener: no eval, no
innerHTML, no inline handler → strict-CSP safe.

Scope: this mode is line-oriented (scrollback + command line). For cursor movement
and colours, see the screen mode below. Of the cursor, it
keeps what line output needs: `\n` and `\r\n` end a line, and a lone `\r` moves
to column 0, so what follows writes over the line. A progress bar
(`\rA descarregar 42%`) therefore stays one line of its own width.

## Screen mode: a console or a shell

`@dxjs/terminal/screen` is a terminal for programs that draw: a login, `bash`, `less`,
`vi`, `top`. It has a grid of cells, colours, the alternate screen and a history, and it
sends every key as it is pressed.

```ts
import { openChannel } from "@dxjs/transport/channel";
import { createScreenTerminal } from "@dxjs/terminal/screen";

const channel = await openChannel("/vms/vm-1/console", { ticket: () => getTicket("vm-1") });
const term = createScreenTerminal({
  onData: (bytes) => channel.send(bytes),
  onResize: (cols, rows) => channel.send(JSON.stringify({ type: "resize", cols, rows })),
});
render(term.view(), host);          // the view takes the size of `host`
term.focus();
for await (const frame of channel) term.write(frame);
```

What a resize looks like is between you and your server; the line above is an example.

- **It needs `@dxjs/ui/ui.css`** (or rules of yours for `.dx-screen*`), and a `host` with a
  height. The first 16 colours are `--dx-ansi-0` … `--dx-ansi-15`.
- **To leave with the keyboard**: Ctrl+Shift+Enter, then Tab. It is written under the
  grid. Translate it, and the names a screen reader says, with `labels`.
- **Shift+PageUp and Shift+PageDown** scroll the history.
- **Ctrl+C is the interrupt.** To copy, select and use Cmd+C or the browser's menu.
- Output is never markup, is never answered, and cannot touch the clipboard or the title.

[ADR 0035](../../docs/adr/0035-terminal-screen-mode.md) lists every sequence it knows, and
what it does not do.
