import sys
from PIL import Image
o,cols=sys.argv[1],int(sys.argv[2]);ims=[Image.open(f'tests/out/{n}.png').convert('RGB') for n in sys.argv[3:]]
w=1900//cols;ims=[i.resize((w,int(i.height*w/i.width)),Image.LANCZOS) for i in ims];h=max(i.height for i in ims);r=-(-len(ims)//cols)
s=Image.new('RGB',(w*cols,h*r),'#555');[s.paste(i,(k%cols*w,k//cols*h)) for k,i in enumerate(ims)];s.save(o)
