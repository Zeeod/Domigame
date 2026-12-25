"""Fait parler les personnages des cartes (Qwen3-TTS, en local), dans la file d'attente des IA du PC.
python parler.py [--only witch,bandit] [--prises 4] ; écrit <carte>_<acteur>_<prise>.wav dans E:/DomigameArt/voix/prises"""
import argparse,glob,json,os,sys,time
sys.path.insert(0,r'C:\IA\Outils\moniteur')
import file_ia,psutil
D=os.path.dirname(os.path.abspath(__file__));S=r'E:\DomigameArt\voix\prises';os.makedirs(S,exist_ok=True)
p=argparse.ArgumentParser();p.add_argument('--only',default='');p.add_argument('--prises',type=int,default=4);o=p.parse_args()
only=[x for x in o.only.split(',') if x];P=o.prises
JEU=' Native French speaker. Exaggerated character acting in a fantasy film, spontaneous and alive, never a narrator, never reading. Dry recording, no music.'
T=json.load(open(os.path.join(D,'voix.json'),encoding='utf8'))
nom=lambda l,k: os.path.join(S,f'{l[0]}_{l[1]}_{k}.wav')
L=[(c,a[0],a[3],a[4]+JEU) for c,v in T.items() if c[0]!='_' and (not only or c in only) for a in v]
L=[l for l in L if not os.path.exists(nom(l,P))]
t=file_ia.Tache('domigame-voix','Voix des cartes de Domigame','🗣️',prio=50)
ph=lambda i:[{'cle':'domigame-voix','nom':'Personnages','fait':i,'total':len(L)}]
try:
    while True:
        t.tour(ph(0),'prépare')
        if psutil.virtual_memory().available>8e9: break
        t.dormir(20,'attend de la mémoire')
    import torch,soundfile as sf
    from qwen_tts import Qwen3TTSModel
    m=Qwen3TTSModel.from_pretrained(glob.glob(r'E:\DomigameArt\hf\hub\models--Qwen--Qwen3-TTS-12Hz-1.7B-VoiceDesign\snapshots\*')[0],device_map='cuda:0',dtype=torch.bfloat16,attn_implementation='sdpa')
    for i,l in enumerate(L):
        t.tour(ph(i),f'{l[0]} : {l[2]}');torch.manual_seed(1000+sum(map(ord,l[0]+l[1])));t0=time.time()
        w,sr=m.generate_voice_design(text=[l[2]]*P,instruct=[l[3]]*P,language=['French']*P,max_new_tokens=75)  # 6 s au plus
        for k,x in enumerate(w,1): sf.write(nom(l,k),x,sr)
        print(l[0],l[1],[round(len(x)/sr,1) for x in w],round(time.time()-t0),'s',flush=True)
    t.fini('terminé')
except file_ia.Arret: t.fini('arrêté',ok=False)
except BaseException as x: t.fini(f'erreur : {x}',ok=False);raise
