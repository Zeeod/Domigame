"""Range les images d'une mini-vidéo dans une seule planche WebP lue par le jeu.
python monter.py <dossier> <carte> <première> <dernière> <coup,coup> <son> [--gamma 0.9] [--fondu 8] [--essai fichier.webp]
coups : numéros d'images ; --fondu : la fin se fond dans le début (scènes sans geste précis) ; --retour : le film va puis revient (caméra qui avance) ; --essai : aperçu animé, sans toucher au jeu"""
import argparse,json,os
import numpy as np
from PIL import Image
D=r'E:\DomigameArt\video';SORTIE=r'E:\Domigame\data\card-images\films'
p=argparse.ArgumentParser()
for x in('src','carte'): p.add_argument(x)
for x in('a','b'): p.add_argument(x,type=int)
for x in('coups','son'): p.add_argument(x)
p.add_argument('--gamma',type=float,default=1);p.add_argument('--fondu',type=int,default=0);p.add_argument('--ips',type=int,default=16);p.add_argument('--retour',action='store_true');p.add_argument('--essai')
o=p.parse_args();W,H,COL=480,320,5
F=np.stack([np.asarray(Image.open(f'{D}/{o.src}/{i:03}.jpg').resize((W,H),Image.LANCZOS),np.float32) for i in range(o.a,o.b+1)])
# Les couleurs dérivent au fil du film : on retire la pente, pas les éclats du feu
t=np.arange(len(F));M=F.mean((1,2));E=F.std((1,2))
pente=lambda v: np.stack([np.polyval(np.polyfit(t,v[:,c],1),t) for c in range(3)],1)
m,e=pente(M),pente(E);F=(F-m[:,None,None])*(e[0]/e)[:,None,None]+m[0]
if o.fondu:
    k=o.fondu;n=len(F)-k;q=(np.arange(1,k+1)/(k+1))[:,None,None,None]
    F=np.concatenate([F[k:n],F[n:]*(1-q)+F[:k]*q]);o.a+=k
if o.retour: F=np.concatenate([F,F[-2:0:-1]])
ms=round(len(F)*1000/24);n=round(len(F)*o.ips/24);F=F[[min(len(F)-1,round(i*24/o.ips)) for i in range(n)]]  # plus léger à charger
F=(255*(F.clip(0,255)/255)**o.gamma).astype(np.uint8);I=[Image.fromarray(x) for x in F]
if o.essai: I[0].save(o.essai,save_all=True,append_images=I[1:],duration=round(ms/n),loop=0,quality=80);raise SystemExit(f'{o.essai} {n} images')
s=Image.new('RGB',(W*COL,H*-(-n//COL)))
for i,x in enumerate(I): s.paste(x,(i%COL*W,i//COL*H))
os.makedirs(SORTIE,exist_ok=True);f=f'{SORTIE}/{o.carte}.webp';s.save(f,quality=62,method=6)
j=SORTIE+'/films.json';L=json.load(open(j)) if os.path.exists(j) else {}
L[o.carte]={'frames':n,'cols':COL,'ms':ms,'hits':[round((int(c)-o.a)*1000/24) for c in o.coups.split(',') if c],'sound':o.son,'v':format(int(os.path.getmtime(f)),'x')}
json.dump(L,open(j,'w'),indent=1);print(os.path.getsize(f)//1024,'Ko',L[o.carte])
