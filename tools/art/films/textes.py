"""Comprend les descriptions de mouvement (umt5, sur le processeur) et les garde dans textes.pt.
Le modèle est lu un étage à la fois : 2 Go de mémoire au lieu de 22.  python textes.py liste.json"""
import glob,json,os,sys,gc,time
import torch,psutil
from gguf import GGUFReader
from gguf.quants import dequantize
from transformers import UMT5EncoderModel,UMT5Config,AutoTokenizer
D=r'E:\DomigameArt\video';H=r'E:\DomigameArt\hf\hub'
wan=glob.glob(H+r'\models--Wan-AI--Wan2.2-TI2V-5B-Diffusers\snapshots\*')[0]
f=glob.glob(H+r'\models--city96--umt5*\snapshots\*\*Q8_0.gguf')[0]
L=json.load(open(sys.argv[1],encoding='utf8'));S=D+r'\textes.pt'
faits=torch.load(S) if os.path.exists(S) else {}
vieux=dict(faits)
if '--compare' in sys.argv: faits={}
todo=[d['mouvement'] for d in L if d['mouvement'] not in faits]
if not todo: sys.exit(print('rien à lire'))
while psutil.virtual_memory().available<5e9: time.sleep(10)  # une autre IA a pris la mémoire
with torch.device('meta'): m=UMT5EncoderModel(UMT5Config.from_pretrained(wan+r'\text_encoder')).to(torch.bfloat16)
N={'attn_q':'layer.0.SelfAttention.q','attn_k':'layer.0.SelfAttention.k','attn_v':'layer.0.SelfAttention.v','attn_o':'layer.0.SelfAttention.o','attn_rel_b':'layer.0.SelfAttention.relative_attention_bias','attn_norm':'layer.0.layer_norm','ffn_norm':'layer.1.layer_norm','ffn_gate':'layer.1.DenseReluDense.wi_0','ffn_up':'layer.1.DenseReluDense.wi_1','ffn_down':'layer.1.DenseReluDense.wo'}
G={t.name:t for t in GGUFReader(f).tensors}
lire=lambda t,l=None: torch.from_numpy(dequantize(t.data if l is None else t.data[l],t.tensor_type).copy()).to(torch.bfloat16)
tok=AutoTokenizer.from_pretrained(wan+r'\tokenizer')
e=tok(todo,return_tensors='pt',padding=True,truncation=True,max_length=512)
mots,rang=e.input_ids.unique(return_inverse=True)
x=lire(G['token_embd.weight'],mots.numpy())[rang]
t0=time.time()
def avant(i):
    def f_(mod,*a):
        mod.load_state_dict({N[n.split('.')[3]]+'.weight':lire(t) for n,t in G.items() if n.startswith(f'enc.blk.{i}.')},strict=True,assign=True)
    return f_
def apres(mod,*a): mod.to('meta'); gc.collect()
for i,b in enumerate(m.encoder.block): b.register_forward_pre_hook(avant(i)); b.register_forward_hook(apres)
m.encoder.final_layer_norm.load_state_dict({'weight':lire(G['enc.output_norm.weight'])},assign=True)
m.eval()
with torch.no_grad(): H_=m.encoder(inputs_embeds=x,attention_mask=e.attention_mask).last_hidden_state
for k,texte in enumerate(todo):
    n=int(e.attention_mask[k].sum()); v=torch.zeros(512,H_.shape[2],dtype=torch.bfloat16); v[:n]=H_[k,e.attention_mask[k].bool()]
    if '--compare' in sys.argv: a=vieux[texte].float(); print('écart',float((a-v.float()).norm()/a.norm()))
    faits[texte]=v
print(len(todo),'textes lus en',round(time.time()-t0),'s')
if '--compare' not in sys.argv: torch.save(faits,S)
