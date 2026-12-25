"""Anime les images des cartes (Wan 2.2 5B Turbo), dans la file d'attente des IA.  python filmer.py liste.json
liste : [{nom, image, mouvement, graine, l, h, n}] ; écrit <nom>/000.jpg… dans E:/DomigameArt/video."""
import glob,json,os,sys,time
sys.path.insert(0,r'C:\IA\Outils\moniteur')
import file_ia,psutil
D=r'E:\DomigameArt\video';H=r'E:\DomigameArt\hf\hub'
L=json.load(open(sys.argv[1],encoding='utf8'))
t=file_ia.Tache('domigame-films','Cartes animées de Domigame','🎬',prio=50)
ph=lambda i:[{'cle':'domigame-films','nom':'Cartes animées','fait':i,'total':len(L)}]
try:
    while True:
        t.tour(ph(0),'prépare')
        if psutil.virtual_memory().available>14e9: break
        t.dormir(20,'attend de la mémoire')
    import torch
    from PIL import Image,ImageOps
    from diffusers import AutoencoderKLWan,WanTransformer3DModel,WanImageToVideoPipeline,UniPCMultistepScheduler,GGUFQuantizationConfig
    wan=glob.glob(H+r'\models--Wan-AI--Wan2.2-TI2V-5B-Diffusers\snapshots\*')[0]
    f=glob.glob(H+r'\models--hum-ma--Wan2.2*\snapshots\*\*Q8_0.gguf')[0]
    T=torch.load(D+r'\textes.pt')
    tr=WanTransformer3DModel.from_single_file(f,quantization_config=GGUFQuantizationConfig(compute_dtype=torch.float16),config=wan,subfolder='transformer',torch_dtype=torch.float16)
    vae=AutoencoderKLWan.from_pretrained(wan,subfolder='vae',torch_dtype=torch.float32);vae.enable_tiling()
    sch=UniPCMultistepScheduler.from_pretrained(wan,subfolder='scheduler',flow_shift=5.0)
    p=WanImageToVideoPipeline(tokenizer=None,text_encoder=None,vae=vae,scheduler=sch,transformer=tr,image_processor=None,image_encoder=None,transformer_2=None,boundary_ratio=None,expand_timesteps=True)
    # le moteur passe par morceaux : la carte garde de la place pour le décodeur
    from diffusers.hooks import apply_group_offloading
    apply_group_offloading(tr,onload_device=torch.device('cuda'),offload_device=torch.device('cpu'),offload_type='block_level',num_blocks_per_group=4)
    vae.to('cuda');p.set_progress_bar_config(disable=True)
    for i,d in enumerate(L):
        if os.path.exists(os.path.join(D,d['nom'],f"{d.get('n',49)-1:03}.jpg")): continue  # déjà fait
        t.verifier(d['nom']);t0=time.time()
        w,h=d.get('l',960),d.get('h',640)
        im=ImageOps.fit(Image.open(d['image']).convert('RGB'),(w,h),Image.LANCZOS)
        r=p(image=im,prompt_embeds=T[d['mouvement']][None].to('cuda',torch.float16),height=h,width=w,num_frames=d.get('n',49),num_inference_steps=4,guidance_scale=1.0,generator=torch.Generator('cpu').manual_seed(d.get('graine',1)),output_type='pil').frames[0]
        o=os.path.join(D,d['nom']);os.makedirs(o,exist_ok=True)
        for k,a in enumerate(r): a.save(f'{o}/{k:03}.jpg',quality=93)
        print(d['nom'],len(r),'images',round(time.time()-t0),'s, mémoire carte',round(torch.cuda.max_memory_allocated()/1e9,1),flush=True)
        assert psutil.virtual_memory().available>1.5e9,'mémoire presque pleine'
    t.fini(f'{len(L)} carte(s)',phases=ph(len(L)))
except file_ia.Arret: t.fini('arrêté',ok=False);print('arrêté par Tom')
except BaseException as x: t.fini('erreur '+type(x).__name__,ok=False);raise
