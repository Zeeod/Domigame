"""Range les images d'une mini-vidéo dans une seule planche WebP lue par le jeu.
python monter.py <dossier> <carte> <première> <dernière> <coup,coup> <son> [gamma]   (coups : numéros d'images)"""
import json,os,sys
from PIL import Image
D=r'E:\DomigameArt\video';SORTIE=r'E:\Domigame\data\card-images\films'
src,carte,a,b,coups,son=sys.argv[1:7];a,b=int(a),int(b);g=float(sys.argv[7]) if len(sys.argv)>7 else 1
W,H,COL=540,360,5;n=b-a+1;clair=[round(255*(v/255)**g) for v in range(256)]*3
s=Image.new('RGB',(W*COL,H*-(-n//COL)))
for i in range(n): s.paste(Image.open(f'{D}/{src}/{a+i:03}.jpg').resize((W,H),Image.LANCZOS).point(clair),(i%COL*W,i//COL*H))
os.makedirs(SORTIE,exist_ok=True);f=f'{SORTIE}/{carte}.webp';s.save(f,quality=74,method=6)
m=SORTIE+'/films.json';L=json.load(open(m)) if os.path.exists(m) else {}
L[carte]={'frames':n,'cols':COL,'ms':round(n*1000/24),'hits':[round((int(c)-a)*1000/24) for c in coups.split(',') if c],'sound':son,'v':format(int(os.path.getmtime(f)),'x')}
json.dump(L,open(m,'w'),indent=1);print(os.path.getsize(f)//1024,'Ko',L[carte])
