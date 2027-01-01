import subprocess
from build import SEG
v="".join(f"[0:a]atrim={a}:{b},asetpts=PTS-STARTPTS,afade=t=in:d=0.015,afade=t=out:st={b-a-.04:0.3f}:d=0.04,adelay={int(s*1000)}:all=1[v{i}];" for i,(a,b,s) in enumerate(SEG))
v+="".join(f"[v{i}]" for i in range(len(SEG)))+f"amix=inputs={len(SEG)}:normalize=0,aresample=48000,highpass=f=70,acompressor=threshold=-26dB:ratio=3:attack=8:release=140:makeup=2.6,volume=5.2dB,apad,atrim=0:60,aformat=channel_layouts=stereo,asplit=2[vo][sc];"
m="[1:a]aresample=48000,atempo=0.955,atrim=0:60,volume='if(lt(t,42),0.55,if(lt(t,57),0.68,1.7))':eval=frame,apad,atrim=0:60[mu];[mu][sc]sidechaincompress=threshold=0.03:ratio=3.5:attack=60:release=500[md];"
x="[2:a]aresample=48000,aformat=channel_layouts=stereo,asplit=2[s1][s2];[s1]volume=0.75,adelay=12770:all=1[a1];[s2]volume=0.6,adelay=12990:all=1[a2];[3:a]aresample=48000,aformat=channel_layouts=stereo,volume=1.5,adelay=29170:all=1[a3];[4:a]aresample=48000,aformat=channel_layouts=stereo,atrim=3:11.2,asetpts=PTS-STARTPTS,volume=13dB,afade=t=in:d=0.8,afade=t=out:st=6.8:d=1.4,adelay=42400:all=1[a4];"
o="[vo][md][a1][a2][a3][a4]amix=inputs=6:normalize=0,atrim=0:60,afade=t=out:st=59.2:d=0.8,alimiter=limit=0.84:level=0[pre]"
subprocess.run(["ffmpeg","-v","error","-y"]+sum([["-i",f"assets/{n}.mp3"] for n in ("voice_raw","music","shutters","match","sea")],[])+["-filter_complex",v+m+x+o,"-map","[pre]","-ar","48000","-ac","2","assets/mix.wav"],check=True)
