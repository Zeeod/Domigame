"""Choisit la meilleure prise de chaque acteur, la mêle au décor de la carte, et monte les ambiances des lieux.
python monter_voix.py [--only witch] [--prise witch.novice=2]   écrit data/voices/<carte>_<acteur>.mp3 et voices.json
(hors du dépôt : la licence des enregistrements interdit de les redistribuer)"""
import argparse,json,os,sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
ICI=Path(__file__).resolve().parent
sys.path.insert(0,str(ICI.parent))
import numpy as np
import mix
PRISES=Path(os.environ.get('DOMINION_VOIX',ICI.parents[3]/'DomigameArt'/'voix'/'prises'))
OUT=ICI.parents[2]/'data'/'voices'
lire=lambda f: {k:v for k,v in json.loads((ICI/f).read_text('utf8')).items() if k[0]!='_'}
M=json.loads((ICI.parent/'mix.json').read_text('utf8'));S=M['sources']
_find=mix.find.__wrapped__
mix.find=lambda p: Path(p) if os.path.isabs(p) else _find(p)
# Derrière la voix : l'univers de la carte (mix.json), ou le feu seul quand le jeu joue déjà le marteau
MONDE={'witch':'brew','militia':'steel','moneylender':'gold','council_room':'village','harbinger':'magic','sentry':'steel','poacher':'nature',
 'merchant':'gold','artisan':'build','bureaucrat':'scholar','bandit':'ride','vassal':'village','throne_room':'royal'}
# (écho, durée) de la pièce ; niveau du décor sous la voix (dB)
PIECE={'council_room':[.2,1.1],'throne_room':[.26,1.4],'witch':[.18,1],'harbinger':[.2,1.1]}
def hauteur(f):
    import librosa
    a,sr=librosa.load(f,sr=16000);p,v,_=librosa.pyin(a,fmin=55,fmax=600,sr=sr,hop_length=320);p=p[v]
    fort=np.nonzero(np.abs(a)>np.abs(a).max()*.05)[0];d=(fort[-1]-fort[0])/sr
    return (float(np.median(p)) if len(p)>5 else 0),d,float(np.abs(a).max())
def meilleure(x):
    carte,(cle,_,vise,texte,_2),force=x
    R=[]
    for f in sorted(PRISES.glob(f'{carte}_{cle}_[0-9].wav')):
        h,d,c=hauteur(f);attendu=max(1,len(texte)/13)
        # La hauteur demandée d'abord ; puis un débit de parole normal (une prise trop longue bafouille)
        note=(abs(np.log2(h/vise)) if h else 1.2)+.5*max(0,d/attendu-1.7)+1.5*max(0,attendu*.55-d)+(3 if c<.05 or d>5.5 else 0)
        R.append((note,int(f.stem[-1]),round(h),round(d,1)))
    if not R: return carte,cle,None
    R.sort();return carte,cle,next((r for r in R if r[1]==force),R[0])
def monter(x):
    nom,couches,piece,src=x;S.update(src)
    a=mix.mix({'layers':couches,'room':piece},{'level':-16},S)
    (OUT/f'{nom}.mp3').write_bytes(mix.mp3(a,96));return nom,round(len(a)/mix.SR*1000)
def main():
    p=argparse.ArgumentParser();p.add_argument('--only',default='');p.add_argument('--prise',action='append',default=[]);o=p.parse_args()
    only=set(filter(None,o.only.split(',')));force={k:int(v) for k,v in (x.split('=') for x in o.prise)}
    OUT.mkdir(parents=True,exist_ok=True);V,L=lire('voix.json'),lire('lieux.json')
    J=OUT/'voices.json';liste=json.loads(J.read_text('utf8')) if J.exists() else {}
    ok=lambda c: not only or c in only
    with ProcessPoolExecutor(6) as pool:
        choix=list(pool.map(meilleure,[(c,a,force.get(f'{c}.{a[0]}')) for c,A in V.items() if ok(c) for a in A]))
        T=[]
        for c,cle,r in choix:
            print(f'{c}.{cle}:',f'prise {r[1]}, {r[2]} Hz, {r[3]} s, écart {r[0]:.1f}' if r else 'pas de prise')
            if not r: continue
            k,i=f'{c}_{cle}',[a[0] for a in V[c]].index(cle)
            if c=='smithy': fond=[['fire',0,-13,1,.5,r[3]+.9]]
            else:
                vs=M['sounds'][MONDE[c]]['versions'];fond=[(list(l)+[0,0,1][len(l)-1:] if len(l)<4 else list(l)) for l in vs[i%len(vs)]['layers']]
                fond=[[l[0],l[1],l[2]-9,*l[3:]] for l in fond]
            T.append((k,[[k,.22,0]]+fond,PIECE.get(c,[.1,.45]),{k:str(PRISES/f'{k}_{r[1]}.wav')}))
        T+=[(f'{c}_{a[0]}',a[2],[.15,.6],{}) for c,A in L.items() if ok(c) for a in A]
        ms=dict(pool.map(monter,T))
    for genre,D in(('voix',V),('lieu',L)):
        for c,A in D.items():
            if ok(c):
                E=[{'id':a[0],'name':a[1],'ms':ms[f'{c}_{a[0]}'],'v':format(int(os.path.getmtime(OUT/f'{c}_{a[0]}.mp3')),'x')} for a in A if f'{c}_{a[0]}' in ms]
                if E: liste[c]={'kind':genre,'voices':E}
    J.write_text(json.dumps(liste,ensure_ascii=False,indent=1),'utf8')
    print(len(liste),'cartes,',sum(f.stat().st_size for f in OUT.glob('*.mp3'))//1024,'Ko')
if __name__=='__main__': main()
