package dev.daybook.pocket;

import android.app.Activity;
import android.app.NotificationManager;
import android.content.ComponentName;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.lang.ref.WeakReference;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    private static final int SAVE=60,RESTORE=61;
    private static final ExecutorService FILES=Executors.newSingleThreadExecutor();
    private static volatile WeakReference<MainActivity> active=new WeakReference<>(null);
    private WebView web;
    private boolean ready,resumed,startFailed;
    private String exportType,exportData,shortcut;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        if(state==null)shortcut=quickAction(getIntent());
        if(Build.VERSION.SDK_INT>=33)setRecentsScreenshotEnabled(false);
        FrameLayout frame=new FrameLayout(this);
        frame.setBackgroundColor(Color.rgb(248,249,245));
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            frame.setOnApplyWindowInsetsListener((v,insets)->{
                android.graphics.Insets i=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(i.left,i.top,i.right,i.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(frame);
        if(Build.VERSION.SDK_INT>=30){
            WindowInsetsController c=getWindow().getInsetsController();
            int mask=WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS|WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if(c!=null)c.setSystemBarsAppearance(mask,mask);
        }
        if(Build.VERSION.SDK_INT>=33)getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
            android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,this::handleBack);
        try{
            web=new WebView(this);
            web.setBackgroundColor(Color.rgb(248,249,245));
            frame.addView(web,new FrameLayout.LayoutParams(-1,-1));
            web.setOverScrollMode(View.OVER_SCROLL_NEVER);
            web.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
            WebSettings s=web.getSettings();
            s.setAllowContentAccess(false);s.setAllowFileAccess(false);s.setBlockNetworkLoads(true);
            s.setJavaScriptCanOpenWindowsAutomatically(false);s.setGeolocationEnabled(false);
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setDomStorageEnabled(false);
            s.setCacheMode(WebSettings.LOAD_NO_CACHE);s.setJavaScriptEnabled(true);
            web.setWebViewClient(new WebViewClient(){
                // Reject links, while letting WebView load the app-initiated document itself.
                // No request interceptor: Android also delivers the internal data: page to it.
                @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest req){return true;}
                @Override public void onReceivedError(WebView v,WebResourceRequest req,WebResourceError error){
                    if(req.isForMainFrame())startupError(frame,"Load "+error.getErrorCode());
                }
                @Override public void onReceivedHttpError(WebView v,WebResourceRequest req,WebResourceResponse error){
                    if(req.isForMainFrame())startupError(frame,"HTTP "+error.getStatusCode());
                }
                @Override public void onPageFinished(WebView v,String url){
                    if(startFailed||ready||"about:blank".equals(url))return;
                    v.evaluateJavascript(OfflinePage.READY_CHECK,result->{
                        if(isDestroyed()||isFinishing()||startFailed||web!=v)return;
                        if(!"true".equals(result)){startupError(frame,"Dashboard");return;}
                        ready=true;
                        if(resumed){call("resume()");showShortcut();}
                    });
                }
            });
            web.addJavascriptInterface(new LocalApi(),"Device");
            String page=OfflinePage.render(name->readAll(getAssets().open(name),2097152));
            web.loadDataWithBaseURL(OfflinePage.ORIGIN,page,"text/html",null,OfflinePage.ORIGIN);
        }catch(Exception ex){
            startupError(frame,"Local setup");
        }
    }
    private void startupError(FrameLayout frame,String stage){
        if(startFailed||isFinishing()||isDestroyed())return;
        startFailed=true;ready=false;
        if(web!=null)web.setVisibility(View.GONE);
        int gap=Math.round(24*getResources().getDisplayMetrics().density);
        LinearLayout panel=new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setGravity(Gravity.CENTER);
        panel.setPadding(gap,gap,gap,gap);
        TextView title=new TextView(this);
        title.setText("Daybook couldn’t start");
        title.setTextSize(22);title.setTextColor(Color.rgb(16,79,64));title.setGravity(Gravity.CENTER);
        panel.addView(title);
        TextView detail=new TextView(this);
        detail.setGravity(Gravity.CENTER);
        detail.setPadding(0,gap,0,gap);
        detail.setText("Try again without clearing app data. This keeps any saved entries on this phone.\n\nDaybook 1.0.1 · "+stage);
        panel.addView(detail);
        Button retry=new Button(this);
        retry.setText("Try again");retry.setOnClickListener(v->recreate());
        panel.addView(retry);
        frame.addView(panel,new FrameLayout.LayoutParams(-1,-1));
    }
    private static byte[] readAll(InputStream stream,int limit)throws IOException{
        if(stream==null)throw new IOException("No stream");
        try(InputStream in=stream;ByteArrayOutputStream out=new ByteArrayOutputStream()){
            int n;byte[] buf=new byte[8192];
            while((n=in.read(buf))!=-1){
                if(out.size()+n>limit)throw new IOException("File exceeds size limit");
                out.write(buf,0,n);
            }
            return out.toByteArray();
        }
    }
    private void call(String code){
        if(web!=null&&ready&&!isFinishing())web.evaluateJavascript("window.Daybook && window.Daybook."+code,null);
    }
    private void message(String text){
        runOnUiThread(()->{
            if(isDestroyed()||isFinishing())return;
            if(ready)call("toast("+JSONObject.quote(text)+")");
            else Toast.makeText(this,text,Toast.LENGTH_SHORT).show();
        });
    }
    static void notifyCredits(){
        MainActivity a=active.get();
        if(a!=null)a.runOnUiThread(()->{if(a.resumed)a.call("syncAlerts()");});
    }
    @Override protected void onResume(){
        super.onResume();resumed=true;active=new WeakReference<>(this);
        if(web!=null)web.onResume();
        call("resume()");showShortcut();
    }
    private static String quickAction(Intent intent){
        if(intent==null||intent.getAction()==null)return null;
        switch(intent.getAction()){
            case "dev.daybook.pocket.PAY":return "newpay";
            case "dev.daybook.pocket.CASH":return "cash";
            case "dev.daybook.pocket.RECEIVE":return "receive";
            default:return null;
        }
    }
    @Override protected void onNewIntent(Intent intent){
        super.onNewIntent(intent);setIntent(intent);
        shortcut=quickAction(intent);
        if(resumed)showShortcut();
    }
    private void showShortcut(){
        if(ready&&shortcut!=null){
            call("shortcut("+JSONObject.quote(shortcut)+")");shortcut=null;
        }
    }
    @Override protected void onPause(){
        resumed=false;if(active.get()==this)active.clear();
        if(web!=null)web.onPause();
        super.onPause();
    }
    @Override protected void onDestroy(){
        ready=false;
        if(web!=null){web.removeJavascriptInterface("Device");web.destroy();web=null;}
        super.onDestroy();
    }
    private void handleBack(){
        if(web==null||!ready){moveTaskToBack(true);return;}
        web.evaluateJavascript("window.Daybook && window.Daybook.back()",handled->{
            if(!"true".equals(handled))moveTaskToBack(true);
        });
    }
    @Override public void onBackPressed(){handleBack();}

    private Intent paymentApp(String name){
        if(name==null)return null;
        String p;
        switch(name){
            case "PhonePe":p="com.phonepe.app";break;
            case "Paytm":p="net.one97.paytm";break;
            case "Google Pay":p="com.google.android.apps.nbu.paisa.user";break;
            case "BHIM":p="in.org.npci.upiapp";break;
            default:return null;
        }
        return getPackageManager().getLaunchIntentForPackage(p);
    }
    private boolean access(){
        ComponentName listener=new ComponentName(this,CreditListener.class);
        if(Build.VERSION.SDK_INT>=27)return getSystemService(NotificationManager.class).isNotificationListenerAccessGranted(listener);
        String flat=Settings.Secure.getString(getContentResolver(),"enabled_notification_listeners");
        if(flat!=null)for(String entry:flat.split(":"))if(listener.equals(ComponentName.unflattenFromString(entry)))return true;
        return false;
    }

    public final class LocalApi {
        @JavascriptInterface public String load(){
            try{return Vault.read(MainActivity.this,"ledger","");}
            catch(Exception ex){return null;}
        }
        @JavascriptInterface public boolean save(String text){
            try{
                if(text==null||text.isEmpty()||text.length()>Vault.MAX)return false;
                Vault.write(MainActivity.this,"ledger",text);
                return true;
            }catch(Exception ex){return false;}
        }
        @JavascriptInterface public boolean installed(String name){
            try{return paymentApp(name)!=null;}catch(Exception ex){return false;}
        }
        @JavascriptInterface public void launch(String name){
            runOnUiThread(()->{
                try{
                    Intent i=paymentApp(name);
                    if(i==null)throw new IllegalStateException();
                    startActivity(i);
                }catch(Exception ex){call("launchFailed()");}
            });
        }
        @JavascriptInterface public String status(){
            try{return new JSONObject().put("mode",Vault.mode(MainActivity.this)).put("granted",access()).toString();}
            catch(Exception ex){return "{\"mode\":\"off\",\"granted\":false}";}
        }
        @JavascriptInterface public boolean capture(String mode){return Vault.setMode(MainActivity.this,mode);}
        @JavascriptInterface public void permissions(){
            runOnUiThread(()->{
                try{startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));}
                catch(Exception ex){message("Notification settings are unavailable. You can paste a credit message instead.");}
            });
        }
        @JavascriptInterface public String parseCredit(String text){
            try{
                CreditParser.Result r=CreditParser.parse(text);
                return r==null?"null":CreditListener.event(r,System.currentTimeMillis(),"Pasted message",true).toString();
            }catch(Exception ex){return "null";}
        }
        @JavascriptInterface public String queued(){
            try{return Vault.read(MainActivity.this,"queue","[]");}
            catch(Exception ex){return "error";}
        }
        @JavascriptInterface public void acknowledge(String ids){
            try{Vault.acknowledge(MainActivity.this,ids);}
            catch(Exception ex){message("Credits are saved. Your alert queue will retry later.");}
        }
        @JavascriptInterface public void exportFile(String fmt,String name,String data){
            if(!("csv".equals(fmt)||"pdf".equals(fmt)||"json".equals(fmt))||data==null||name==null||
                !name.matches("Daybook-[A-Za-z0-9-]+\\.(csv|pdf|json)"))return;
            runOnUiThread(()->{
                if(exportData!=null){message("Finish the current export first.");return;}
                exportData=data;exportType=fmt;
                String mime="pdf".equals(fmt)?"application/pdf":"csv".equals(fmt)?"text/csv":"application/json";
                Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(mime).putExtra(Intent.EXTRA_TITLE,name);
                try{startActivityForResult(i,SAVE);}
                catch(Exception ex){exportData=null;message("Couldn’t open the file picker.");}
            });
        }
        @JavascriptInterface public void importBackup(){
            runOnUiThread(()->{
                Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("*/*").putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"application/json","text/plain","application/octet-stream"});
                try{startActivityForResult(i,RESTORE);}
                catch(Exception ex){message("Couldn’t open the file picker.");}
            });
        }
    }
    @Override protected void onActivityResult(int request,int result,Intent intent){
        super.onActivityResult(request,result,intent);
        if(request!=SAVE&&request!=RESTORE)return;
        final String payload=exportData,fmt=exportType;
        exportData=null;exportType=null;
        if(result!=RESULT_OK||intent==null||intent.getData()==null)return;
        Uri uri=intent.getData();
        if(!"content".equals(uri.getScheme())){message("Please select a file with the Android picker.");return;}
        FILES.execute(()->{
            try{
                if(request==RESTORE){
                    String text=new String(readAll(getContentResolver().openInputStream(uri),Vault.MAX),StandardCharsets.UTF_8);
                    String arg=JSONObject.quote(text).replace("\u2028","\\u2028").replace("\u2029","\\u2029");
                    runOnUiThread(()->call("restorePreview("+arg+")"));
                }else{
                    if(payload==null){message("Export was interrupted. Please export again.");return;}
                    try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){
                        if(out==null)throw new IOException("No output");
                        if("pdf".equals(fmt))ReportPdf.create(new JSONObject(payload),out);
                        else out.write(payload.getBytes(StandardCharsets.UTF_8));
                        out.flush();
                    }
                    message("File saved");
                }
            }catch(Exception ex){
                message(request==SAVE?"Couldn’t save this file. Check available space.":"Couldn’t read the backup. Your entries are unchanged.");
            }
        });
    }
}
