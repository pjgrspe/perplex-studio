"""Speech worker for studio-voice.mjs. Runs inside the engine's own virtualenv; reads one job file."""
import json
import os
import sys
import urllib.request
import hashlib

import truststore

truststore.inject_into_ssl()  # use the system certificate store (works behind company proxies)

import soundfile as sf

KOKORO_BASE = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1/"
KOKORO_FILES = {
    "kokoro-v1.0.onnx": "beb0d1848dee9a49da392cc3df26958d46cfa35d321edf434f52949153f0df3a",
    "voices-v1.0.bin": "bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d",
}


def kokoro_files(home):
    for name, digest in KOKORO_FILES.items():
        path = os.path.join(home, name)
        if not os.path.exists(path):
            urllib.request.urlretrieve(KOKORO_BASE + name, path + ".part")
            with open(path + ".part", "rb") as f:
                got = hashlib.file_digest(f, "sha256").hexdigest()
            if got != digest:
                os.remove(path + ".part")
                raise SystemExit(f"{name}: checksum mismatch, download discarded")
            os.replace(path + ".part", path)
    return [os.path.join(home, n) for n in KOKORO_FILES]


def qwen(kind):
    import torch
    from qwen_tts import Qwen3TTSModel

    device = "cuda:0" if torch.cuda.is_available() else "cpu"
    return torch, Qwen3TTSModel.from_pretrained(f"Qwen/Qwen3-TTS-12Hz-1.7B-{kind}", device_map=device, dtype=torch.bfloat16)


def main():
    with open(sys.argv[1], encoding="utf-8") as f:
        job = json.load(f)
    engine, task = job["engine"], job["task"]
    if engine == "kokoro":
        from kokoro_onnx import Kokoro

        model = Kokoro(*kokoro_files(job["home"]))
        for line in job.get("lines", []):
            audio, sr = model.create(line["text"], voice=job["voice"], speed=line.get("speed", 1.0), lang=job.get("lang", "en-us"))
            sf.write(line["out"], audio, sr, subtype="PCM_16")
            print("done", line["id"], flush=True)
        return
    torch, model = qwen("VoiceDesign" if task == "design" else "Base")
    if task == "design":
        torch.manual_seed(job.get("seed", 7))
        wavs, sr = model.generate_voice_design(text=job["text"], language=job["language"], instruct=job["describe"])
        sf.write(job["out"], wavs[0], sr, subtype="PCM_16")
        return
    if not job.get("lines"):
        return
    prompt = model.create_voice_clone_prompt(ref_audio=job["ref"], ref_text=job["refText"])
    for line in job["lines"]:
        torch.manual_seed(line.get("seed", 7))
        wavs, sr = model.generate_voice_clone(text=line["text"], language=job["language"], voice_clone_prompt=prompt)
        sf.write(line["out"], wavs[0], sr, subtype="PCM_16")
        print("done", line["id"], flush=True)


main()
