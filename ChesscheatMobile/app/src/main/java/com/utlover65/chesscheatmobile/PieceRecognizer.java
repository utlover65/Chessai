package com.utlover65.chesscheatmobile;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Color;
import java.io.DataInputStream;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.Locale;

/** Linear SVM trained on augmented crops from the user's Chess.com custom-piece theme.
 * Labels: . p n b r q k P N B R Q K. This is theme-specific, not a universal model. */
public final class PieceRecognizer {
    private static final char[] LABELS={'.','p','n','b','r','q','k','P','N','B','R','Q','K'};
    private static final int SIDE=24, FEATURES=SIDE*SIDE, CLASSES=13;
    private final float[][] weights=new float[CLASSES][FEATURES];
    private final float[] bias=new float[CLASSES];
    private PieceRecognizer(){}

    public static final class Result {
        public final String fen; public final String placement; public final int uncertainSquares;
        public final float minMargin; public final boolean rotated;
        Result(String f,String p,int u,float m,boolean r){fen=f;placement=p;uncertainSquares=u;minMargin=m;rotated=r;}
    }

    public static PieceRecognizer load(Context context) throws Exception {
        PieceRecognizer model=new PieceRecognizer();
        InputStream in=context.getAssets().open("pieces_custom_theme_v1.bin");
        byte[] bytes=new byte[in.available()];int off=0,n;while((n=in.read(bytes,off,bytes.length-off))>0)off+=n;in.close();
        ByteBuffer b=ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN);
        if(b.get()!='C'||b.get()!='H'||b.get()!='P'||b.get()!='1')throw new Exception("Piece model header is invalid.");
        int classes=b.getInt(),features=b.getInt();
        if(classes!=CLASSES||features!=FEATURES)throw new Exception("Piece model dimensions do not match this app.");
        for(int c=0;c<CLASSES;c++)for(int i=0;i<FEATURES;i++)model.weights[c][i]=b.getFloat();
        for(int c=0;c<CLASSES;c++)model.bias[c]=b.getFloat();
        return model;
    }

    public Result recognize(Bitmap screen, BoardDetector.Result board) {
        char[][] grid=new char[8][8];int uncertain=0;float minMargin=Float.MAX_VALUE;
        float cell=board.size/8f;
        for(int row=0;row<8;row++)for(int col=0;col<8;col++){
            int x0=board.left+Math.round(col*cell),x1=board.left+Math.round((col+1)*cell);
            int y0=board.top+Math.round(row*cell),y1=board.top+Math.round((row+1)*cell);
            int w=x1-x0,h=y1-y0,trim=Math.max(2,Math.round(Math.min(w,h)*.07f));
            x0+=trim;x1-=trim;y0+=trim;y1-=trim;
            Bitmap crop=Bitmap.createBitmap(screen,x0,y0,Math.max(1,x1-x0),Math.max(1,y1-y0));
            Bitmap scaled=Bitmap.createScaledBitmap(crop,SIDE,SIDE,true);if(crop!=scaled)crop.recycle();
            float[] features=new float[FEATURES];int k=0;
            for(int y=0;y<SIDE;y++)for(int x=0;x<SIDE;x++){
                int color=scaled.getPixel(x,y);int gray=(int)(.299*Color.red(color)+.587*Color.green(color)+.114*Color.blue(color));
                features[k++]=gray<105?1f:0f;
            }
            scaled.recycle();
            float best=-Float.MAX_VALUE,second=-Float.MAX_VALUE;int bestClass=0;
            for(int c=0;c<CLASSES;c++){
                float score=bias[c];for(int j=0;j<FEATURES;j++)score+=weights[c][j]*features[j];
                if(score>best){second=best;best=score;bestClass=c;}else if(score>second)second=score;
            }
            float margin=best-second;minMargin=Math.min(minMargin,margin);
            if(bestClass!=0&&margin<.70f)uncertain++;
            grid[row][col]=LABELS[bestClass];
        }
        // Determine board orientation from the relative vertical positions of the two kings.
        int whiteKing=-1,blackKing=-1;
        for(int r=0;r<8;r++)for(int c=0;c<8;c++){if(grid[r][c]=='K')whiteKing=r;if(grid[r][c]=='k')blackKing=r;}
        boolean rotate=whiteKing>=0&&blackKing>=0&&whiteKing<blackKing;
        if(rotate){char[][] flipped=new char[8][8];for(int r=0;r<8;r++)for(int c=0;c<8;c++)flipped[7-r][7-c]=grid[r][c];grid=flipped;}
        StringBuilder placement=new StringBuilder();
        for(int r=0;r<8;r++){
            int empty=0;
            for(int c=0;c<8;c++){char p=grid[r][c];if(p=='.')empty++;else{if(empty>0){placement.append(empty);empty=0;}placement.append(p);}}
            if(empty>0)placement.append(empty);if(r<7)placement.append('/');
        }
        String rights="";
        if(grid[7][4]=='K'){if(grid[7][7]=='R')rights+="K";if(grid[7][0]=='R')rights+="Q";}
        if(grid[0][4]=='k'){if(grid[0][7]=='r')rights+="k";if(grid[0][0]=='r')rights+="q";}
        if(rights.isEmpty())rights="-";
        // Static screenshots cannot reliably reveal whose turn, en-passant square, or move counters.
        int whiteKings=0,blackKings=0;for(int r=0;r<8;r++)for(int c=0;c<8;c++){if(grid[r][c]=='K')whiteKings++;if(grid[r][c]=='k')blackKings++;}
        if(whiteKings!=1||blackKings!=1)throw new IllegalStateException("Could not confidently identify exactly one king of each color. Try a clearer board screenshot.");
        String fen=placement+" w "+rights+" - 0 1";
        return new Result(fen,placement.toString(),uncertain,minMargin,rotate);
    }
}
