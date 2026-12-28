// The smallest WebSocket server the tests need: RFC 6455 framing over node:http, one
// frame per message, no extensions. Test-only: it trusts its client.
import { createHash } from "node:crypto";
import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo, Socket } from "node:net";

export interface Peer {
  req: IncomingMessage;
  send(data: Uint8Array | string): void;
  close(code?: number, reason?: string): void;
  /** Cut the connection with no close frame (the client sees 1006). */
  drop(): void;
  onFrame: (data: Buffer | string) => void;
}

const frame = (op: number, body: Buffer): Buffer => {
  const n = body.length;
  const head = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.from([0x80 | op, 126, n >> 8, n & 255]) : Buffer.alloc(10);
  if (n >= 65536) {
    head[0] = 0x80 | op;
    head[1] = 127;
    head.writeBigUInt64BE(BigInt(n), 2);
  }
  return Buffer.concat([head, body]);
};
const closeBody = (code?: number, reason = ""): Buffer =>
  code === undefined ? Buffer.alloc(0) : Buffer.concat([Buffer.from([code >> 8, code & 255]), Buffer.from(reason)]);

export async function wsServer(onPeer: (p: Peer) => void, refuse?: number): Promise<{ url: string; stop: () => Promise<void> }> {
  const sockets = new Set<Socket>();
  const server = createServer();
  server.on("upgrade", (req, socket: Socket) => {
    sockets.add(socket);
    socket.on("error", () => {});
    if (refuse) return void socket.end(`HTTP/1.1 ${refuse} No\r\ncontent-length: 0\r\n\r\n`);
    const accept = createHash("sha1").update(req.headers["sec-websocket-key"] + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64");
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nupgrade: websocket\r\nconnection: Upgrade\r\nsec-websocket-accept: ${accept}\r\n\r\n`);
    const peer: Peer = {
      req,
      send: (d) => void socket.write(typeof d === "string" ? frame(1, Buffer.from(d)) : frame(2, Buffer.from(d))),
      close: (code, reason) => void socket.write(frame(8, closeBody(code, reason))),
      drop: () => void socket.destroy(),
      onFrame: () => {},
    };
    let buf: Buffer = Buffer.alloc(0);
    socket.on("data", (chunk: Buffer) => {
      buf = Buffer.concat([buf, chunk]);
      for (;;) {
        if (buf.length < 6) return;
        let n = buf[1]! & 127;
        let at = 2;
        if (n === 126) (n = buf.readUInt16BE(2)), (at = 4);
        else if (n === 127) (n = Number(buf.readBigUInt64BE(2))), (at = 10);
        if (buf.length < at + 4 + n) return;
        const mask = buf.subarray(at, at + 4);
        const body = Buffer.from(buf.subarray(at + 4, at + 4 + n));
        for (let i = 0; i < n; i++) body[i]! ^= mask[i & 3]!;
        const op = buf[0]! & 15;
        buf = buf.subarray(at + 4 + n);
        if (op === 8) return void socket.end(frame(8, body));
        if (op === 1) peer.onFrame(body.toString());
        else if (op === 2) peer.onFrame(body);
      }
    });
    onPeer(peer);
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  return {
    url: `ws://127.0.0.1:${(server.address() as AddressInfo).port}/console`,
    stop: async () => {
      for (const s of sockets) s.destroy();
      await new Promise((r) => server.close(r));
    },
  };
}
