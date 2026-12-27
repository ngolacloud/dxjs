// The screen terminal under the strict CSP. The test plays the other side.
import { mount } from "@dxjs/component";
import { createScreenTerminal } from "@dxjs/terminal/screen";

const w = window as unknown as Record<string, unknown>;
const sent: string[] = [];
const sizes: string[] = [];
const decoder = new TextDecoder();
const term = createScreenTerminal({ onData: (b) => void sent.push(decoder.decode(b)), onResize: (c, r) => void sizes.push(`${c}x${r}`) });
w.term = term;
w.sent = sent;
w.sizes = sizes;
w.stop = mount(() => term.view(), document.getElementById("app")!, {});
w.__dxready = true;
