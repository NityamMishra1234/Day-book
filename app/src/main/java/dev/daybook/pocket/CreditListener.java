package dev.daybook.pocket;

import android.app.Notification;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/** Optional, local-only credit extraction. No notification body or account number is saved. */
public final class CreditListener extends NotificationListenerService {
    private static final ExecutorService WORK=Executors.newSingleThreadExecutor();
    static String source(String pkg){
        switch(pkg){
            case "com.phonepe.app":return "PhonePe";
            case "net.one97.paytm":return "Paytm";
            case "com.google.android.apps.nbu.paisa.user":return "Google Pay";
            case "in.org.npci.upiapp":return "BHIM";
            case "com.google.android.apps.messaging":
            case "com.samsung.android.messaging":
            case "com.android.mms":
            case "com.android.messaging":
            case "com.microsoft.android.smsorganizer": return "SMS";
            default:return null;
        }
    }
    private static String text(Bundle b,String key) {
        CharSequence s=b.getCharSequence(key);
        return s==null?"":s.toString().trim();
    }
    static JSONObject event(CreditParser.Result r,long at,String source,boolean review)throws Exception{
        return new JSONObject().put("key",r.key(at)).put("at",at).put("source",source)
            .put("name",r.name).put("amount",r.amount).put("review",review);
    }
    @Override public void onNotificationPosted(StatusBarNotification sbn) {
        try{
            final String mode=Vault.mode(this);
            if("off".equals(mode))return;
            final String source=source(sbn.getPackageName());
            if(source==null)return;
            Notification n=sbn.getNotification();
            if(n==null||n.extras==null||(n.flags&Notification.FLAG_GROUP_SUMMARY)!=0)return;
            final String title=text(n.extras,Notification.EXTRA_TITLE);
            String body=text(n.extras,Notification.EXTRA_BIG_TEXT);
            if(body.isEmpty())body=text(n.extras,Notification.EXTRA_TEXT);
            if("SMS".equals(source)&&body.isEmpty())return;
            final String candidate="SMS".equals(source)?body:(title.equalsIgnoreCase(body)?body:title+" "+body);
            final boolean review=!"auto".equals(mode)||("SMS".equals(source)&&!title.matches("^[A-Z0-9]{2}-[A-Z]{6}(?:-[ST])?$"));
            final long at=sbn.getPostTime();
            WORK.execute(()->{
                try{
                    CreditParser.Result r=CreditParser.parse(candidate);
                    if(r==null||"off".equals(Vault.mode(this)))return;
                    Vault.enqueue(this,event(r,at,source,review));
                    MainActivity.notifyCredits();
                }catch(Exception ignored){ /* Never log financial data. */ }
            });
        }catch(RuntimeException ignored){ /* Malformed or protected notification. */ }
    }
}
