"""Fire and candle loops from the filmed clips: cropped, crossfaded on themselves so that no seam is seen, small mp4"""
import sys, av, numpy as np
src, dst, x, y, w, h, start, dur, fade, size, black, speed = sys.argv[1], sys.argv[2], *map(float, sys.argv[3:])
out_w = int(size); out_h = int(round(size * h / w / 2) * 2)
frames = []
with av.open(src) as c:
    s = c.streams.video[0]; fps = float(s.average_rate); W, H = s.width, s.height
    for f in c.decode(s):
        t = f.time
        if t < start: continue
        if t > start + dur + fade: break
        a = f.to_ndarray(format='rgb24')[int(y*H):int((y+h)*H), int(x*W):int((x+w)*W)]
        g = av.VideoFrame.from_ndarray(np.ascontiguousarray(a), format='rgb24').reformat(out_w, out_h, interpolation='AREA').to_ndarray(format='rgb24').astype(np.float32)
        g = np.clip((g - black) * 255 / (255 - black), 0, 255)
        # The camera turned the hottest parts blue: back to the yellow of a real fire
        g[..., 1] = np.minimum(g[..., 1], g[..., 0] * 0.9); g[..., 2] = np.minimum(g[..., 2], g[..., 1] * 0.62)
        frames.append(g)
n = int(dur * fps); k = min(len(frames) - n, int(fade * fps))
loop = frames[:n]
for i in range(k):
    a = i / k; loop[i] = np.sqrt(frames[i] ** 2 * a + frames[n + i] ** 2 * (1 - a))
with av.open(dst, 'w', options={'movflags': 'faststart'}) as c:
    s = c.add_stream('libx264', rate=int(round(fps * speed))); s.width, s.height, s.pix_fmt = out_w, out_h, 'yuv420p'; s.options = {'crf': '25', 'preset': 'slow'}
    for f in loop:
        for p in s.encode(av.VideoFrame.from_ndarray(f.astype(np.uint8), format='rgb24')): c.mux(p)
    for p in s.encode(): c.mux(p)
print(dst, fps, n, k, W, H, out_w, out_h)
