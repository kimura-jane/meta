"""Build a separate local-only web artifact with isolated room and audio settings."""
import argparse
import json
import re
import shutil
from pathlib import Path

PRODUCTION_PARTYKIT = "kimurameta.kimura-jane.partykit.dev"
ROOT = Path(__file__).resolve().parents[2]

def prepare(destination: Path, host: str, room: str, audio_channel: str) -> None:
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*(?:\.[a-z0-9][a-z0-9-]*)+", host) or host == PRODUCTION_PARTYKIT:
        raise ValueError("use a dedicated staging PartyKit DNS hostname")
    for value in (room, audio_channel):
        if not re.fullmatch(r"ios-[A-Za-z0-9_-]{8,55}", value):
            raise ValueError("use dedicated ios- IDs (8+ characters after prefix), not the public room or channel")
    if destination.exists():
        raise ValueError("output directory must not exist; existing files will never be overwritten")
    (destination / "js").mkdir(parents=True)
    for name in ("index.html", "style.css", "IMG_3206.jpeg", "ogp_meta_1200x630.jpg"):
        shutil.copy2(ROOT / name, destination / name)
    html = destination / "index.html"
    text = html.read_text(encoding="utf-8")
    text = text.replace("</head>", '<meta name="jomon-ios-staging" content="1"></head>', 1)
    controls = ('<div class="ios-room-safety"><button type="button" id="ios-room-audio-mute" '
                'aria-pressed="false">聞こえる音：オン</button> '
                '<button type="button" id="ios-chat-reset" hidden>チャットの非表示を解除</button></div><div id="ios-moderation"></div>')
    text = text.replace('<div id="chat-messages"></div>', controls + '<div id="chat-messages"></div>', 1)
    text = re.sub(r'    <meta property="og:url"[^>]+>\n', '', text)
    text = text.replace('https://raw.githubusercontent.com/kimura-jane/meta/main/', './')
    html.write_text(text, encoding="utf-8")
    css = destination / "style.css"
    with css.open("a", encoding="utf-8") as file:
        file.write("\n.ios-room-safety { display: flex; flex-wrap: wrap; gap: 6px; padding: 3px 0; }\n"
            ".ios-room-safety button, .ios-chat-hide { min-height: 32px; padding: 3px 7px; background: #222; color: #fff; border: 1px solid #666; border-radius: 5px; }\n"
            ".ios-chat-hide { margin-left: 6px; } .chat-message[hidden] { display: none !important; }\n")
    for name in ("chara", "stage"):
        shutil.copytree(ROOT / name, destination / name)
    replacements = {"PARTYKIT_HOST": host, "ROOM_ID": room, "AGORA_CHANNEL": audio_channel}
    raw_prefix = "https://raw.githubusercontent.com/kimura-jane/meta/main/"
    for file in (ROOT / "js").glob("*.js"):
        src = file.read_text(encoding="utf-8").replace(raw_prefix, "./")
        if file.name == "connection.js":
            for key, value in replacements.items():
                src, count = re.subn(r"(const " + key + r" = )'[^']+';", lambda m: m[1] + json.dumps(value) + ";", src)
                if count != 1:
                    raise RuntimeError(f"unable to configure {key}; do not deploy this artifact")
        (destination / "js" / file.name).write_text(src, encoding="utf-8")

if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--output", type=Path, required=True)
    p.add_argument("--staging-partykit-host", required=True)
    p.add_argument("--staging-room", required=True)
    p.add_argument("--staging-agora-channel", required=True)
    a = p.parse_args()
    try:
        prepare(a.output, a.staging_partykit_host, a.staging_room, a.staging_agora_channel)
    except (ValueError, RuntimeError) as exc:
        p.exit(1, f"{exc}\n")
    print("Prepared a local artifact. Nothing was deployed.")
