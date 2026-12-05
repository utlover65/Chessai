package com.utlover65.chesscheatmobile;

import android.graphics.Bitmap;
import android.graphics.Color;

/** Locates the largest square 8x8 checkerboard using alternating square-color samples. */
public final class BoardDetector {
    public static final class Result {
        public final int left, top, size; public final double confidence;
        Result(int l,int t,int s,double c){left=l;top=t;size=s;confidence=c;}
    }
    private BoardDetector(){}
    public static Result detect(Bitmap src) {
        if(src==null)return null;
        int w=src.getWidth(),h=src.getHeight(),min=Math.min(w,h);
        // Typical app boards occupy most of one screen dimension. Keep a broad lower bound
        // for smaller embedded boards while avoiding tiny checker-like UI patterns.
        int start=Math.max(160,(int)(min*.56f)),end=min;
        Result best=null;double bestScore=-1000;
        for(int size=start;size<=end;size+=Math.max(4,min/90)){
            int stride=Math.max(8,size/40);
            for(int y=0;y+size<=h;y+=stride)for(int x=0;x+size<=w;x+=stride){
                double s=score(src,x,y,size);if(s>bestScore){bestScore=s;best=new Result(x,y,size,s);}
            }
        }
        if(best==null)return null;
        Result coarse=best;int radius=Math.max(12,min/30);
        for(int size=Math.max(start,coarse.size-radius);size<=Math.min(end,coarse.size+radius);size+=2)
            for(int y=Math.max(0,coarse.top-radius);y<=Math.min(h-size,coarse.top+radius);y+=2)
                for(int x=Math.max(0,coarse.left-radius);x<=Math.min(w-size,coarse.left+radius);x+=2){
                    double s=score(src,x,y,size);if(s>bestScore){bestScore=s;best=new Result(x,y,size,s);}
                }
        return bestScore<8.0?null:best;
    }
    private static double lum(int c){return .2126*Color.red(c)+.7152*Color.green(c)+.0722*Color.blue(c);}
    private static double score(Bitmap b,int x,int y,int size){
        double cell=size/8.0,evenSum=0,oddSum=0,evenSq=0,oddSq=0;int evenN=0,oddN=0;
        // Four samples per square, away from both grid lines and the center artwork.
        double[] offsets={.08,.92};
        for(int r=0;r<8;r++)for(int f=0;f<8;f++){
            double sum=0;int count=0;
            for(double oy:offsets)for(double ox:offsets){
                int px=Math.min(b.getWidth()-1,x+(int)((f+ox)*cell));
                int py=Math.min(b.getHeight()-1,y+(int)((r+oy)*cell));
                sum+=lum(b.getPixel(px,py));count++;
            }
            double value=sum/count;
            if(((r+f)&1)==0){evenSum+=value;evenSq+=value*value;evenN++;}
            else{oddSum+=value;oddSq+=value*value;oddN++;}
        }
        double em=evenSum/evenN,om=oddSum/oddN;
        double es=Math.sqrt(Math.max(0,evenSq/evenN-em*em));
        double os=Math.sqrt(Math.max(0,oddSq/oddN-om*om));
        return Math.abs(em-om)-.20*(es+os);
    }
}
