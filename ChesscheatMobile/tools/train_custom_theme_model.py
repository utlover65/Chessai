import cv2, numpy as np, os, json
from sklearn.svm import LinearSVC
from sklearn.metrics import classification_report
img=cv2.imread('/mnt/data/1000166372.jpg');L,T,S=34,158,712
labels=['.','p','n','b','r','q','k','P','N','B','R','Q','K']
back_black=['r','n','b','q','k','b','n','r'];back_white=['R','N','B','Q','K','B','N','R']
source={k:[] for k in labels}
for r in range(8):
 for f in range(8):
  lab='.'
  if r==0:lab=back_black[f]
  elif r==1:lab='p'
  elif r==6:lab='P'
  elif r==7:lab=back_white[f]
  x0=int(L+f*S/8);x1=int(L+(f+1)*S/8);y0=int(T+r*S/8);y1=int(T+(r+1)*S/8)
  c=img[y0:y1,x0:x1];m=int(c.shape[0]*.07);source[lab].append(c[m:-m,m:-m])
templates={k:source[k][0] for k in labels}
def prep(crop,scale=1,dx=0,dy=0,threshold=105):
 h,w=crop.shape[:2];canvas=np.full((h,w,3),235,np.uint8)
 nw=max(4,int(w*scale));nh=max(4,int(h*scale));res=cv2.resize(crop,(nw,nh),interpolation=cv2.INTER_AREA if scale<1 else cv2.INTER_CUBIC)
 x=(w-nw)//2+dx;y=(h-nh)//2+dy;x0=max(0,x);y0=max(0,y);x1=min(w,x+nw);y1=min(h,y+nh)
 if x1>x0 and y1>y0:canvas[y0:y1,x0:x1]=res[y0-y:y1-y,x0-x:x1-x]
 gray=cv2.cvtColor(canvas,cv2.COLOR_BGR2GRAY)
 mask=(gray<threshold).astype(np.float32)
 return cv2.resize(mask,(24,24),interpolation=cv2.INTER_AREA).reshape(-1)
rng=np.random.default_rng(1234);X=[];Y=[]
for lab in labels:
 n=1000
 for i in range(n):
  X.append(prep(templates[lab],float(rng.uniform(.84,1.16)),int(rng.integers(-4,5)),int(rng.integers(-4,5)),int(rng.integers(90,121))))
  Y.append(labels.index(lab))
X=np.asarray(X,np.float32);Y=np.asarray(Y)
clf=LinearSVC(C=.15,max_iter=30000,class_weight='balanced').fit(X,Y)
print('augmented train accuracy',np.mean(clf.predict(X)==Y))
# Test every original source tile from the actual board
Xt=[];Yt=[]
for lab in labels:
 for c in source[lab]:Xt.append(prep(c));Yt.append(labels.index(lab))
Xt=np.asarray(Xt);Yt=np.asarray(Yt);pred=clf.predict(Xt)
print('original screenshot tiles accuracy',np.mean(pred==Yt));print(classification_report(Yt,pred,target_names=labels,zero_division=0))
W=clf.coef_.astype('<f4');B=clf.intercept_.astype('<f4')
out='/mnt/data/ChesscheatMobile/app/src/main/assets/pieces_custom_theme_v1.bin'
with open(out,'wb') as f:f.write(b'CHP1');f.write(np.array([len(labels),24*24],dtype='<i4').tobytes());f.write(W.tobytes());f.write(B.tobytes())
meta={'labels':labels,'input':'24x24 binary ink mask flattened; LinearSVC','training_source':'User-provided Chess.com custom-piece opening screenshot','synthetic_examples_per_class':1000,'training_accuracy':float(np.mean(clf.predict(X)==Y)),'source_tile_accuracy':float(np.mean(pred==Yt)),'limitations':'Trained on one custom theme screenshot; not universal across all chess themes. Accuracy on the source tiles is not an independent generalization benchmark.'}
json.dump(meta,open('/mnt/data/ChesscheatMobile/app/src/main/assets/pieces_custom_theme_v1.json','w'),indent=2)
print('saved model',os.path.getsize(out))
