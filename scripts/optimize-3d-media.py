#!/usr/bin/env python3
"""Optimize only the known 3D media; keep originals unless quality and size gates pass."""
import pathlib, subprocess, tempfile, re, shutil
root = pathlib.Path("public/assets")
paths = [root / "rox-studio-v2" / (p + ext) for p in ("g0/web","g0/erp","g0/mobile","g0/ai","g1/data") for ext in (".mp4","-still.webp")]
paths += [root / "rox-workspace-refined.mp4", root / "rox-workspace-refined.webp"]
def run(*args):
    return subprocess.run(args, capture_output=True, text=True, check=True)
if not shutil.which("ffmpeg"):
    raise SystemExit("FFmpeg required")
for src in paths:
    old = src.stat().st_size
    with tempfile.TemporaryDirectory() as tmp:
        dst = pathlib.Path(tmp) / src.name
        video = src.suffix == ".mp4"
        try:
            opts = ["-c:v","libx264","-preset","slow","-crf","23","-pix_fmt","yuv420p","-movflags","+faststart","-an"] if video else ["-c:v","libwebp","-quality","83","-compression_level","6","-frames:v","1"]
            run("ffmpeg","-nostdin","-v","error","-y","-i",str(src),*opts,str(dst))
            new = dst.stat().st_size
            if new >= old * .95:
                print(f"{src}: retained ({old} bytes; candidate {new})")
                continue
            out = run("ffmpeg","-nostdin","-i",str(src),"-i",str(dst),"-lavfi","[0:v][1:v]ssim","-an","-f","null","-").stderr
            scores = re.findall(r"All:([0-9.]+)",out)
            score = float(scores[-1]) if scores else 0
            if score < .985:
                print(f"{src}: retained (SSIM {score:.4f})")
                continue
            shutil.copyfile(dst,src)
            print(f"{src}: {old} -> {new} bytes; SSIM {score:.4f}")
        except subprocess.CalledProcessError as e:
            print(f"{src}: retained (encoder or quality check failed)")
