"""Собрать ролик 4K из записи /?demo&reel=<имя>&lang=<язык> (кадры, журнал звуков и надписи в video/frames/).

Запуск: python3 -I tools/make-reel.py [--music путь.mp3]
Выход в video/reels/ (не в git):
  <имя>-<язык>.mp4        — надписи + звуки игры (для TikTok/Reels: трендовый трек добавить в приложении)
  <имя>-<язык>-music.mp4  — то же + музыка (для YouTube Shorts); по умолчанию музыка игры
  <имя>-<язык>-clean.mp4  — без надписей (свой монтаж)
  <имя>-<язык>-cover.jpg  — обложка 1080×1920
Звуки игры кладутся по журналу из done.json точно по кадрам (файлы public/sounds/<имя>.mp3).
"""
import json
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FR = os.path.join(ROOT, 'video', 'frames')
OUT = os.path.join(ROOT, 'video', 'reels')
SOUNDS = os.path.join(ROOT, 'public', 'sounds')
SFX_DB = 2.0  # звуки игры чуть громче исходника
MUSIC_DB = -15.0  # музыка под звуками
HOOK_MAX = 4.0  # крючок висит не дольше, с
ERR_SHOW = 0.8  # «не туда!»
FLASH = 0.25  # красная вспышка при ошибке
CARD_AFTER = 0.4  # карточка игры после призыва
COVER_AT = 0.2  # кадр для обложки (поле ещё запутано)
END_DIM = 0.55  # затемнение под финальной карточкой
TARGET_S = 15.0  # Shorts досматривают короткие: длиннее — ускоряем картинку и звук
MAX_SPEED = 1.5


def ff(args):
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *args], check=True)


def main():
    music = os.path.join(ROOT, 'public', 'sounds', 'music.mp3')
    if '--music' in sys.argv:
        music = sys.argv[sys.argv.index('--music') + 1]
    done = json.load(open(os.path.join(FR, 'done.json')))
    fps, n = done['fps'], done['frames']
    name = f"{done['reel']}-{done['lang'] or 'xx'}"
    dur = round(n / fps, 3)
    m = done['marks']
    os.makedirs(OUT, exist_ok=True)

    # --- звук игры по журналу ---
    sfx = os.path.join(FR, 'sfx.wav')
    events = [e for e in done['sounds'] if os.path.exists(os.path.join(SOUNDS, e['name'] + '.mp3'))]
    args = ['-f', 'lavfi', '-t', str(dur), '-i', 'anullsrc=r=48000:cl=stereo']
    parts = []
    for i, e in enumerate(events, start=1):
        args += ['-i', os.path.join(SOUNDS, e['name'] + '.mp3')]
        ms = int(e['t'] * 1000)
        parts.append(f"[{i}:a]aresample=48000,aformat=channel_layouts=stereo,adelay={ms}|{ms},volume={e['gain']:.3f}[s{i}]")
    mix = ''.join(f'[s{i}]' for i in range(1, len(events) + 1))
    fc = ';'.join(parts + [f"[0:a]{mix}amix=inputs={len(events) + 1}:normalize=0:duration=first,volume={SFX_DB}dB[a]"])
    ff(args + ['-filter_complex', fc, '-map', '[a]', '-t', str(dur), sfx])

    # --- картинка: кадры → чистое видео 4K (длинное — ускоряется вместе со звуком) ---
    clean = os.path.join(OUT, name + '-clean.mp4')
    enc = ['-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', str(fps)]
    speed = round(min(MAX_SPEED, max(1.0, dur / TARGET_S)), 3)
    ff(['-framerate', str(fps), '-i', os.path.join(FR, '%05d.jpg'), '-i', sfx,
        '-filter_complex', f'[0:v]setpts=PTS/{speed}[v];[1:a]atempo={speed}[a]', '-map', '[v]', '-map', '[a]', *enc,
        '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', clean])
    if speed > 1:
        dur = round(dur / speed, 3)
        m = {k: ([x / speed for x in v] if isinstance(v, list) else v / speed) for k, v in m.items()}

    # --- надписи поверх ---
    cap = lambda k: os.path.join(FR, f'cap-{k}.png')
    win, end = m['win'], m['end']
    lv = m.get('levels', [0])
    inputs = ['-i', clean]
    # под призывом и карточкой фон темнеет — окно победы игры не спорит с карточкой
    chain, last, idx = [f"[0:v]drawbox=x=0:y=0:w=iw:h=ih:color=black@{END_DIM}:t=fill:enable='gte(t,{end})'[b0]"], 'b0', 1

    def over(png, cond):
        nonlocal last, idx
        inputs.extend(['-i', png])
        chain.append(f"[{last}][{idx}:v]overlay=0:0:enable='{cond}'[v{idx}]")
        last = f'v{idx}'
        idx += 1

    if len(lv) > 1 and os.path.exists(cap('hook2')):
        over(cap('hook'), f'lt(t,{lv[1]})')
        over(cap('hook2'), f'between(t,{lv[1]},{end})')
    else:
        over(cap('hook'), f'lt(t,{min(win, HOOK_MAX)})')
    flash = ''
    if 'err' in m:
        e = m['err']
        over(cap('err'), f'between(t,{e},{e + ERR_SHOW})')
        flash = f",drawbox=x=0:y=0:w=iw:h=ih:color=red@0.28:t=fill:enable='between(t,{e},{e + FLASH})'"
    over(cap('end'), f'gte(t,{end})')
    over(cap('card'), f'gte(t,{end + CARD_AFTER})')
    fc = ';'.join(chain) + f';[{last}]format=yuv420p{flash}[v]'

    out = os.path.join(OUT, name + '.mp4')
    loud = 'loudnorm=I=-14:TP=-1.5:LRA=11'
    ff([*inputs, '-filter_complex', fc + f';[0:a]{loud}[a]', '-map', '[v]', '-map', '[a]', *enc,
        '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out])

    # --- версия с музыкой (YouTube) ---
    if os.path.exists(music):
        outm = os.path.join(OUT, name + '-music.mp4')
        fade = max(0.0, dur - 1.2)
        ff(['-i', out, '-stream_loop', '-1', '-i', music, '-filter_complex',
            f"[1:a]volume={MUSIC_DB}dB,afade=t=in:d=0.3,afade=t=out:st={fade}:d=1.2,atrim=0:{dur}[mu];"
            f"[0:a][mu]amix=inputs=2:normalize=0:duration=first,{loud}[a]",
            '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', outm])

    # --- обложка 1080×1920: запутанное поле + крючок ---
    cover = os.path.join(OUT, name + '-cover.jpg')
    ff(['-ss', str(COVER_AT), '-i', clean, '-i', cap('hook'), '-filter_complex',
        '[0:v][1:v]overlay=0:0,scale=1080:1920:flags=lanczos', '-frames:v', '1', '-q:v', '2', cover])
    print(f'{out} — {dur} с, ускорение ×{speed}, звуков {len(events)}')


if __name__ == '__main__':
    main()
