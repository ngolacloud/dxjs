# ADR 0035 — Terminal: a screen mode, written here, beside the line mode

> **Status:** PROPOSED (built; waits for the owner's decision)
> **Date:** 2026-12-27
> **Upstream context:** issue #91, which asks to revisit "VT/ANSI emulation is out of
> scope". The bytes come over the channel of [ADR 0030](0030-two-way-channel.md).

---

## 1. Decision

1. **`@dxjs/terminal/screen`, an entry of its own.** `createTerminal` stays as it is, for
   logs, with its tests and its 675 B. The screen mode is 6.6 kB.
2. **Our own emulator, no dependency.** xterm.js does more, and is larger by an order of
   magnitude; it also writes `<style>` elements, which a strict CSP refuses without a
   nonce. What a login, bash, less, vi and top use is about 50 sequences.
3. **Two layers.** `createVt` is bytes in, cells out, with no DOM. `createScreenTerminal`
   draws it and reads the keyboard.
4. **Colours through the CSSOM** (`element.style.color`), which `style-src` does not
   restrict. The first 16 are the page's, as `--dx-ansi-0` to `--dx-ansi-15`.
5. **Nothing is ever answered.** A query that types its answer into the session is a way
   in for whoever writes the output. A program that asks waits a moment and goes on.
6. **Limits:** 1000 × 500 cells, 1000 lines of history unless told otherwise, 32
   parameters of up to 65535, 8 combining marks on a cell. A string sequence is skipped,
   not stored.
7. **Every key goes to the session**, Tab too. **Ctrl+Shift+Enter** moves the focus to the
   readable copy of the screen, and Tab goes on from there. It is written under the grid,
   where everyone sees it, and it describes the field.
8. **Two texts for a screen reader:** a copy of the screen, to read at will, and a live
   region that says each completed line once, 10 at most at a time. A full-screen program
   redraws all the time, so on the alternate screen nothing is said.

## 2. What it understands

| Group | Sequences |
| --- | --- |
| Controls | BS HT LF VT FF CR SO SI; CAN and SUB end a sequence; BEL does nothing |
| ESC | `7` `8` `D` `E` `H` `M` `c`, `( 0` `( B` `) 0` `) B` (line drawing) |
| Cursor | CSI `A B C D E F G H I Z a d e f` and `` ` ``, `s` `u` |
| Erase and edit | CSI `J` (0–3) `K` `X` `@` `P` `L` `M` `S` `T` `b` |
| Margins, tabs | CSI `r`, `g` |
| Colours | CSI `m`: 0–4 7–9 21–24 27–29, 16, 256 and true colours, `;` or `:` |
| Modes | `4`; `?1 ?6 ?7 ?25 ?47 ?1047 ?1048 ?1049 ?2004`; `! p` (soft reset) |
| Text | UTF-8 across chunks, wide and combining characters |

Anything else is consumed and not shown: title, clipboard (OSC 52), hyperlinks (their
text stays), queries, DCS, mouse modes, blinking, cursor shapes. The characters that
reorder text (U+202E and its kin) are dropped.

## 3. Proof

- The table of the issue. Sessions of bash, less, top, vim and BusyBox vi, recorded from
  the real programs: the text, the colours and the cursor are those of tmux for the same
  bytes, in one piece and byte by byte, which is a split at every position at once.
- 300 seeded runs of random bytes and sequences, checked after each write.
- In Chromium, under `style-src 'self'`: colours, size, keys, paste, composition, the way
  out, both texts, history.

## 4. Not there

- **The mouse, for the program.** Selecting text is the browser's.
- **Reflow.** A narrower screen cuts its lines; the program draws them again.
- **Answers to queries.** vim does without; a program that needs one does not work.
- **Emoji joined by ZWJ** take the columns of their parts, as in tmux and bash.
- **htop, tmux inside it, emacs, nano** were not recorded. They use sequences of the table
  and may work.
- **Copy with Ctrl+C.** That is the interrupt. Cmd+C, or the menu, copies.
