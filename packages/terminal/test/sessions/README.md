# Recorded sessions

Each `.bin` holds the bytes a real program wrote to an 80 × 24 terminal with
`TERM=xterm-256color`. `index.json` says where to stop: `inside`, with the program on
screen, and `end`, after it left.

| File | Program |
| --- | --- |
| `bash.bin` | bash 5 (Debian 12): line editing, colours, wide characters, reverse search |
| `less.bin` | less (Debian): paging, search |
| `top.bin` | top (procps, Debian 12): colours, columns |
| `vim.bin` | vim: split windows, syntax colours, search, wide characters |
| `busybox-vi.bin` | vi (BusyBox) |

They were made in containers with no network, or with an empty home, on files made for
them: there is no data of anyone in them.

Each `.expected` is the same bytes replayed in tmux and read back with
`tmux capture-pane -p -e`: the cursor on the first line, then the rows with their colours.
So the expected screen comes from another terminal, not from this one.
