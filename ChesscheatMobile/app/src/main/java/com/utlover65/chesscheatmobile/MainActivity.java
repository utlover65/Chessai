package com.utlover65.chesscheatmobile;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.media.projection.MediaProjectionManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.Gravity;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

public class MainActivity extends Activity {
    private static final int CAPTURE_REQUEST=7301;
    private TextView status;
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout root = new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(28, 36, 28, 28); root.setBackgroundColor(0xff111318);
        TextView title = new TextView(this); title.setText("♟  Chesscheat Mobile"); title.setTextSize(25); title.setTextColor(0xffffffff); title.setPadding(0,0,0,18); root.addView(title);
        TextView desc = new TextView(this); desc.setText("Floating chess study overlay\n\n1. Start the floating control.\n2. Open a chessboard in another app.\n3. Return here and tap Capture & locate board.\n4. Approve Android screen sharing.\n5. Switch to the chess app, open the floating bubble, and tap Capture visible chessboard now.\n6. Reopen the panel; recognized FEN is filled automatically. Verify it and toggle side to move if needed.\n\nThe included trained classifier supports the illustrated Chess.com theme in your supplied screenshot. It is not universal across all chess-piece themes."); desc.setTextSize(15); desc.setTextColor(0xffd4d8df); root.addView(desc);
        Button grant = new Button(this); grant.setText("Grant display-over-other-apps permission"); root.addView(grant);
        Button start = new Button(this); start.setText("Start floating overlay"); root.addView(start);
        Button capture = new Button(this); capture.setText("Capture screen & recognize chessboard"); root.addView(capture);
        status = new TextView(this); status.setTextColor(0xffb8c0cc); status.setPadding(0,18,0,0); root.addView(status);
        grant.setOnClickListener(v -> { if (Build.VERSION.SDK_INT >= 23 && !Settings.canDrawOverlays(this)) startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:"+getPackageName()))); else status.setText("Overlay permission is already granted."); });
        start.setOnClickListener(v -> { if (Build.VERSION.SDK_INT >= 23 && !Settings.canDrawOverlays(this)) { status.setText("Grant overlay permission first."); startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:"+getPackageName()))); return; } Intent svc=new Intent(this,FloatingOverlayService.class); startService(svc); status.setText("Floating Chesscheat control started. Switch to your chess app, then return here to approve screen capture."); });
        capture.setOnClickListener(v->{MediaProjectionManager m=(MediaProjectionManager)getSystemService(Context.MEDIA_PROJECTION_SERVICE);status.setText("Approve Android screen sharing to locate the board.");startActivityForResult(m.createScreenCaptureIntent(),CAPTURE_REQUEST);});
        root.setGravity(Gravity.TOP); setContentView(root);
    }
    @Override protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);if(request==CAPTURE_REQUEST){if(result==RESULT_OK&&data!=null){Intent svc=new Intent(this,FloatingOverlayService.class);svc.setAction("CAPTURE_SCREEN");svc.putExtra("resultCode",result);svc.putExtra("resultData",data);if(Build.VERSION.SDK_INT>=26)startForegroundService(svc);else startService(svc);status.setText("Screen capture approved. Auto monitor is scanning every second…");}else status.setText("Screen capture was cancelled.");}}
}
