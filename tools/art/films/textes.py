"""Comprend les descriptions de mouvement (umt5, sur le processeur) et les garde dans textes.pt.  python textes.py liste.json"""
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
todo=[d['mouvement'] for d in L if d['mouvement'] not in faits]
if not todo: sys.exit(print('rien à lire'))
assert psutil.virtual_memory().available>16e9,'pas assez de mémoire libre'
with torch.device('meta'): m=UMT5EncoderModel(UMT5Config.from_pretrained(wan+r'\text_encoder'))
N={'attn_q':'layer.0.SelfAttention.q','attn_k':'layer.0.SelfAttention.k','attn_v':'layer.0.SelfAttention.v','attn_o':'layer.0.SelfAttention.o','attn_rel_b':'layer.0.SelfAttention.relative_attention_bias','attn_norm':'layer.0.layer_norm','ffn_norm':'layer.1.layer_norm','ffn_gate':'layer.1.DenseReluDense.wi_0','ffn_up':'layer.1.DenseReluDense.wi_1','ffn_down':'layer.1.DenseReluDense.wo'}
sd={}
for t in GGUFReader(f).tensors:
    p=t.name.split('.')
    k={'token_embd':'shared.weight'}.get(p[0]) or ('encoder.final_layer_norm.weight' if t.name.startswith('enc.output_norm') else f'encoder.block.{p[2]}.{N[p[3]]}.weight')
    sd[k]=torch.from_numpy(dequantize(t.data,t.tensor_type).copy()).to(torch.bfloat16)
sd['encoder.embed_tokens.weight']=sd['shared.weight']
r=m.load_state_dict(sd,strict=False,assign=True);print('manque',r.missing_keys,'en trop',r.unexpected_keys);del sd;gc.collect()
m.eval();tok=AutoTokenizer.from_pretrained(wan+r'\tokenizer')
for x in todo:
    t0=time.time();e=tok(x,return_tensors='pt',truncation=True,max_length=512)
    with torch.no_grad(): h=m(**e).last_hidden_state[0]
    v=torch.zeros(512,h.shape[1],dtype=torch.bfloat16);v[:h.shape[0]]=h;faits[x]=v
    print('lu',round(time.time()-t0),'s',float(h.float().std()),flush=True)
torch.save(faits,S)
