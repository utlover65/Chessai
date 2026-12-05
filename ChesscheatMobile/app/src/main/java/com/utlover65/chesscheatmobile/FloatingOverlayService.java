package com.utlover65.chesscheatmobile;

import android.app.Service;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.PixelFormat;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.Image;
import android.media.ImageReader;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Handler;
import android.os.Looper;
import android.content.Intent;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.os.IBinder;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.content.Context;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.graphics.Typeface;
import android.widget.ScrollView;
import org.json.JSONObject;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class FloatingOverlayService extends Service {
    private WindowManager wm; private View bubble, panel; private ArrowView arrow;
    private WindowManager.LayoutParams bubbleParams, panelParams, arrowParams;
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private String move=""; private String lastFen=START; private EditText fenInput, ratingInput, leftInput, topInput, sizeInput; private TextView status;
    private MediaProjection projection; private VirtualDisplay virtualDisplay; private ImageReader imageReader;
    private static final String START="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

    @Override public void onCreate(){super.onCreate();wm=(WindowManager)getSystemService(WINDOW_SERVICE);showBubble();}
    private int overlayType(){return android.os.Build.VERSION.SDK_INT>=26?WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY:WindowManager.LayoutParams.TYPE_PHONE;}
    private WindowManager.LayoutParams params(int w,int h,int flags){return new WindowManager.LayoutParams(w,h,overlayType(),flags,PixelFormat.TRANSLUCENT);}
    private TextView text(String s,int size){TextView t=new TextView(this);t.setText(s);t.setTextSize(size);t.setTextColor(Color.WHITE);return t;}
    private Button button(String s){Button b=new Button(this);b.setText(s);return b;}
    private EditText field(String value,String hint){EditText e=new EditText(this);e.setSingleLine(true);e.setText(value);e.setHint(hint);e.setTextColor(Color.WHITE);e.setHintTextColor(0xffaaaaaa);e.setTextSize(12);e.setBackgroundTintList(android.content.res.ColorStateList.valueOf(0xff777777));return e;}
    private void showBubble(){
        TextView b=text("♟",23);b.setGravity(Gravity.CENTER);b.setBackground(makeBg(0xffa52f3d,100));
        bubble=b;bubbleParams=params(dp(54),dp(54),WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE|WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN);bubbleParams.gravity=Gravity.TOP|Gravity.END;bubbleParams.x=dp(12);bubbleParams.y=dp(170);
        b.setOnClickListener(v->togglePanel());b.setOnTouchListener(new View.OnTouchListener(){float sx,sy;int ox,oy;public boolean onTouch(View v,MotionEvent e){if(e.getAction()==0){sx=e.getRawX();sy=e.getRawY();ox=bubbleParams.x;oy=bubbleParams.y;return false;}if(e.getAction()==2){bubbleParams.x=Math.max(0,ox+(int)(sx-e.getRawX()));bubbleParams.y=Math.max(0,oy+(int)(e.getRawY()-sy));wm.updateViewLayout(bubble,bubbleParams);return true;}return false;}});
        wm.addView(b,bubbleParams);
    }
    private android.graphics.drawable.GradientDrawable makeBg(int color,int radius){android.graphics.drawable.GradientDrawable d=new android.graphics.drawable.GradientDrawable();d.setColor(color);d.setCornerRadius(dp(radius));d.setStroke(dp(1),0xff777777);return d;}
    private int dp(int n){return (int)(n*getResources().getDisplayMetrics().density+.5f);}
    private void togglePanel(){if(panel!=null){removePanel();return;}buildPanel();}
    private void removePanel(){if(panel!=null){try{wm.removeView(panel);}catch(Exception ignored){}panel=null;}}
    private void buildPanel(){
        LinearLayout box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);box.setPadding(dp(14),dp(12),dp(14),dp(12));box.setBackground(makeBg(0xee171a20,18));
        TextView heading=text("CHESSCHEAT · FLOATING STUDY",16);heading.setTypeface(null,Typeface.BOLD);box.addView(heading);
        fenInput=field(lastFen,"FEN position");box.addView(fenInput,new LinearLayout.LayoutParams(-1,dp(52)));
        ratingInput=field("1500","Target strength (100–3000 Elo)");box.addView(ratingInput,new LinearLayout.LayoutParams(-1,dp(45)));
        TextView ratingHelp=text("Strength is an approximate analysis preset, not a certified playing rating.",10);ratingHelp.setTextColor(0xffc2c6ce);box.addView(ratingHelp);
        TextView calibration=text("Board position on screen (%)",12);calibration.setPadding(0,dp(7),0,0);box.addView(calibration);
        LinearLayout coords=new LinearLayout(this);leftInput=field("2","Left");topInput=field("17","Top");sizeInput=field("74","Size");coords.addView(leftInput,new LinearLayout.LayoutParams(0,dp(43),1));coords.addView(topInput,new LinearLayout.LayoutParams(0,dp(43),1));coords.addView(sizeInput,new LinearLayout.LayoutParams(0,dp(43),1));box.addView(coords);
        TextView help=text("Left / Top / Size are percentages of the screen. Adjust them to align the arrow with the chessboard.",11);help.setTextColor(0xffc2c6ce);box.addView(help);
        status=text("Ready. Enter a position from a completed game or a study.",12);status.setPadding(0,dp(8),0,dp(4));box.addView(status);
        LinearLayout row=new LinearLayout(this);Button analyze=button("Analyze & show arrow");Button hide=button("Close");row.addView(analyze,new LinearLayout.LayoutParams(0,-2,2));row.addView(hide,new LinearLayout.LayoutParams(0,-2,1));box.addView(row);
        Button turn=button("Toggle side to move (White / Black)");box.addView(turn);
        Button captureBoard=button("Capture visible chessboard now");box.addView(captureBoard);
        Button clear=button("Hide arrow");box.addView(clear);
        ScrollView scroll=new ScrollView(this);scroll.addView(box);
        panel=scroll;panelParams=params(Math.min(dp(360),getResources().getDisplayMetrics().widthPixels-dp(24)),WindowManager.LayoutParams.WRAP_CONTENT,WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL|WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN);panelParams.gravity=Gravity.TOP|Gravity.CENTER_HORIZONTAL;panelParams.y=dp(70);wm.addView(panel,panelParams);
        analyze.setOnClickListener(v->analyze());hide.setOnClickListener(v->removePanel());captureBoard.setOnClickListener(v->{removePanel();new Handler(Looper.getMainLooper()).postDelayed(this::readCapturedFrame,500);});turn.setOnClickListener(v->{String[] parts=fenInput.getText().toString().trim().split("\\s+");if(parts.length==6){parts[1]=parts[1].equals("w")?"b":"w";fenInput.setText(String.join(" ",parts));lastFen=fenInput.getText().toString();}});clear.setOnClickListener(v->{move="";removeArrow();status.setText("Arrow hidden.");});
    }
    private void analyze(){final String fen=fenInput.getText().toString().trim();final int rating=Math.max(100,Math.min(3000,parse(ratingInput.getText().toString(),1500)));final int depth=depthForRating(rating);status.setText("Analyzing at approximately "+rating+" Elo (search depth "+depth+")…");worker.execute(()->{HttpURLConnection c=null;String error=null;String best="";try{if(!validFen(fen))throw new Exception("Invalid FEN. Use all six FEN fields.");String q="fen="+URLEncoder.encode(fen,"UTF-8")+"&depth="+depth;c=(HttpURLConnection)new URL("https://stockfish.online/api/s/v2.php?"+q).openConnection();c.setConnectTimeout(15000);c.setReadTimeout(30000);int code=c.getResponseCode();BufferedReader r=new BufferedReader(new InputStreamReader(code>=200&&code<300?c.getInputStream():c.getErrorStream(),StandardCharsets.UTF_8));StringBuilder out=new StringBuilder();String l;while((l=r.readLine())!=null)out.append(l);r.close();if(code<200||code>=300)throw new Exception("Analysis server HTTP "+code);JSONObject j=new JSONObject(out.toString());if(!j.optBoolean("success",false))throw new Exception(j.optString("error","Analysis failed"));String raw=j.optString("bestmove","");String[] p=raw.trim().split("\\s+");best=p.length>1?p[1]:raw;if(best.length()<4)throw new Exception("Engine did not return a usable move.");}catch(Exception ex){error=ex.getMessage();}finally{if(c!=null)c.disconnect();}final String m=best,err=error;new android.os.Handler(getMainLooper()).post(()->{if(err!=null){status.setText(err);return;}move=m;status.setText("Best move: "+m+" · target "+rating+" Elo preset (depth "+depth+") · drawing arrow");showArrow();});});}
    private int parse(String s,int d){try{return Integer.parseInt(s.trim());}catch(Exception e){return d;}}
    // The current remote endpoint exposes search depth, not UCI limit-strength.
    // This is deliberately an approximate difficulty-to-depth mapping, not an Elo guarantee.
    private int depthForRating(int elo){
        double x=(Math.max(100,Math.min(3000,elo))-100)/2900.0;
        return Math.max(1,Math.min(15,(int)Math.round(1+14*Math.pow(x,0.72))));
    }
    private boolean validFen(String fen){String[] p=fen.split("\\s+");if(p.length!=6||!p[1].matches("[wb]")||!p[2].matches("-|K?Q?k?q?")||!p[3].matches("-|[a-h][36]"))return false;String[] ranks=p[0].split("/");if(ranks.length!=8)return false;for(String rank:ranks){int n=0;for(char x:rank.toCharArray()){if(x>='1'&&x<='8')n+=x-'0';else if("pnbrqkPNBRQK".indexOf(x)>=0)n++;else return false;}if(n!=8)return false;}return true;}
    private void showArrow(){removeArrow();arrow=new ArrowView();arrowParams=params(-1,-1,WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE|WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE|WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN|WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS);arrowParams.gravity=Gravity.TOP|Gravity.LEFT;wm.addView(arrow,arrowParams);}
    private void removeArrow(){if(arrow!=null){try{wm.removeView(arrow);}catch(Exception ignored){}arrow=null;}}
    private class ArrowView extends View {Paint p=new Paint(3);ArrowView(){super(FloatingOverlayService.this);setLayerType(View.LAYER_TYPE_SOFTWARE,null);}protected void onDraw(Canvas c){super.onDraw(c);if(move.length()<4)return;float sw=getResources().getDisplayMetrics().widthPixels,sh=getResources().getDisplayMetrics().heightPixels;float left=sw*percent(leftInput,2)/100f,top=sh*percent(topInput,17)/100f,size=Math.min(sw,sh)*percent(sizeInput,74)/100f;float cell=size/8f;float[] a=center(move.substring(0,2),left,top,cell),b=center(move.substring(2,4),left,top,cell);p.setColor(0xffff3333);p.setStrokeWidth(Math.max(dp(4),cell*.075f));p.setStrokeCap(Paint.Cap.ROUND);p.setStyle(Paint.Style.STROKE);c.drawLine(a[0],a[1],b[0],b[1],p);p.setStyle(Paint.Style.FILL);float angle=(float)Math.atan2(b[1]-a[1],b[0]-a[0]);float len=cell*.32f;Path path=new Path();path.moveTo(b[0],b[1]);path.lineTo((float)(b[0]-len*Math.cos(angle-.55)),(float)(b[1]-len*Math.sin(angle-.55)));path.lineTo((float)(b[0]-len*Math.cos(angle+.55)),(float)(b[1]-len*Math.sin(angle+.55)));path.close();c.drawPath(path,p);p.setColor(0x66ffcc00);c.drawCircle(a[0],a[1],cell*.22f,p);c.drawCircle(b[0],b[1],cell*.22f,p);}
        float[] center(String s,float l,float t,float cell){int file=s.charAt(0)-'a',rank=s.charAt(1)-'1';return new float[]{l+(file+.5f)*cell,t+(7-rank+.5f)*cell};}float percent(EditText e,int d){try{return Math.max(0,Math.min(100,Float.parseFloat(e.getText().toString())));}catch(Exception ex){return d;}}}
    @Override public int onStartCommand(Intent i,int f,int id){
        if(i!=null && "CAPTURE_SCREEN".equals(i.getAction())) startCapture(i);
        return START_STICKY;
    }
    private void startCapture(Intent intent){
        int result=intent.getIntExtra("resultCode",0);
        Intent data=intent.getParcelableExtra("resultData");
        if(data==null){setStatus("Screen capture permission data missing.");return;}
        try{
            if(android.os.Build.VERSION.SDK_INT>=26){
                String channel="chesscheat_capture";
                NotificationManager nm=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);
                nm.createNotificationChannel(new NotificationChannel(channel,"Chesscheat screen capture",NotificationManager.IMPORTANCE_LOW));
                Notification n=new Notification.Builder(this,channel).setContentTitle("Chesscheat").setContentText("Capturing chessboard for study").setSmallIcon(android.R.drawable.ic_menu_camera).build();
                if(android.os.Build.VERSION.SDK_INT>=29) startForeground(41,n,ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION); else startForeground(41,n);
            }
            MediaProjectionManager mpm=(MediaProjectionManager)getSystemService(MEDIA_PROJECTION_SERVICE);
            projection=mpm.getMediaProjection(result,data);
            if(projection==null)throw new Exception("Android did not provide screen capture.");
            android.util.DisplayMetrics dm=new android.util.DisplayMetrics();wm.getDefaultDisplay().getRealMetrics(dm);
            int w=dm.widthPixels,h=dm.heightPixels,dpi=dm.densityDpi;
            imageReader=ImageReader.newInstance(w,h,PixelFormat.RGBA_8888,2);
            projection.registerCallback(new MediaProjection.Callback(){@Override public void onStop(){releaseCapture();}},new Handler(Looper.getMainLooper()));
            virtualDisplay=projection.createVirtualDisplay("ChesscheatCapture",w,h,dpi,DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,imageReader.getSurface(),null,null);
            setStatus("Screen sharing is ready. Switch to the chess app, open the floating panel, and tap Capture visible chessboard now.");
        }catch(Exception e){setStatus("Capture failed: "+e.getMessage());releaseCapture();}
    }
    private void readCapturedFrame(){
        if(imageReader==null)return;
        Image image=null;
        try{
            image=imageReader.acquireLatestImage();
            if(image==null){setStatus("No screen frame received. Try capture again.");return;}
            Image.Plane plane=image.getPlanes()[0];android.graphics.Rect crop=image.getCropRect();
            int pixelStride=plane.getPixelStride(),rowStride=plane.getRowStride();
            Bitmap full=Bitmap.createBitmap(rowStride/pixelStride,image.getHeight(),Bitmap.Config.ARGB_8888);
            full.copyPixelsFromBuffer(plane.getBuffer());
            Bitmap frame=Bitmap.createBitmap(full,crop.left,crop.top,crop.width(),crop.height());full.recycle();
            final Bitmap captured=frame;
            worker.execute(()->{
                BoardDetector.Result r=BoardDetector.detect(captured);
                PieceRecognizer.Result recognized=null;String recognitionError=null;
                if(r!=null){try{recognized=PieceRecognizer.load(FloatingOverlayService.this).recognize(captured,r);}catch(Exception ex){recognitionError=ex.getMessage();}}
                captured.recycle();
                final PieceRecognizer.Result result=recognized;final String modelError=recognitionError;
                new Handler(Looper.getMainLooper()).post(()->{
                    if(r==null){setStatus("Screen captured, but no clear 8×8 board was found. Try a full-screen board and capture again.");}
                    else {
                        android.util.DisplayMetrics dm=new android.util.DisplayMetrics();wm.getDefaultDisplay().getRealMetrics(dm);
                        int screenW=dm.widthPixels,screenH=dm.heightPixels;
                        if(leftInput!=null)leftInput.setText(String.valueOf(Math.round(100f*r.left/screenW)));
                        if(topInput!=null)topInput.setText(String.valueOf(Math.round(100f*r.top/screenH)));
                        if(sizeInput!=null)sizeInput.setText(String.valueOf(Math.round(100f*r.size/Math.min(screenW,screenH))));
                        if(result!=null){lastFen=result.fen;if(fenInput!=null)fenInput.setText(lastFen);
                            setStatus("Recognized 64 squares · "+result.uncertainSquares+" low-confidence pieces · "+(result.rotated?"board rotated to White-bottom":"White-bottom orientation")+". FEN filled in. Verify side to move and any uncertain squares before analysis.");
                        } else setStatus("Board found, but piece model failed: "+modelError);
                    }
                    releaseCapture();
                });
            });
        }catch(Exception e){setStatus("Could not process captured frame: "+e.getMessage());releaseCapture();}
        finally{if(image!=null)image.close();}
    }
    private void setStatus(String s){new Handler(Looper.getMainLooper()).post(()->{if(status!=null)status.setText(s);else android.widget.Toast.makeText(this,s,android.widget.Toast.LENGTH_LONG).show();});}
    private void releaseCapture(){try{if(virtualDisplay!=null)virtualDisplay.release();}catch(Exception ignored){}virtualDisplay=null;try{if(imageReader!=null)imageReader.close();}catch(Exception ignored){}imageReader=null;MediaProjection old=projection;projection=null;try{if(old!=null)old.stop();}catch(Exception ignored){}stopForeground(true);}

    @Override public void onDestroy(){removePanel();removeArrow();if(bubble!=null)try{wm.removeView(bubble);}catch(Exception ignored){}worker.shutdownNow();super.onDestroy();}
    @Override public IBinder onBind(Intent i){return null;}
}
