package dev.daybook.pocket;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Base64;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipFile;

/** Host-side regression check against a packaged APK. Run with JDK 17 or newer. */
public final class OfflinePageTest {
    private static void check(boolean ok,String message){
        if(!ok)throw new AssertionError(message);
    }
    static byte[] read(ZipFile zip,String name)throws IOException{
        if(zip.getEntry(name)==null)throw new IOException("Missing "+name);
        try(InputStream in=zip.getInputStream(zip.getEntry(name))){return in.readAllBytes();}
    }
    public static void main(String[] args)throws Exception{
        try(ZipFile apk=new ZipFile(args[0])){
            String dex=new String(read(apk,"classes.dex"),StandardCharsets.ISO_8859_1);
            check(!dex.contains("shouldInterceptRequest"),"An interceptor could reject the offline data: document");
            check(dex.contains("loadDataWithBaseURL")&&dex.contains("setBlockNetworkLoads"),"Offline loading missing");
            check(dex.contains(OfflinePage.READY_CHECK),"Dashboard-ready check absent");
            OfflinePage.Assets assets=name->read(apk,"assets/"+name);
            String html=OfflinePage.render(assets);
            check(html.contains("id=\"page\"")&&html.contains("id=\"nav\""),"Page roots missing");
            check(!html.contains("<script src=")&&!html.contains("<link href="),"Unexpected external resources");
            check(html.contains("connect-src 'none'")&&html.contains("frame-src 'none'"),"CSP changed");
            Matcher token=Pattern.compile("script-src 'nonce-([a-f0-9]{32})'").matcher(html);
            check(token.find(),"Missing script policy");
            String nonce=token.group(1);
            String font=Base64.getEncoder().encodeToString(assets.read("Inter.woff2"));
            check(html.contains("data:font/woff2;base64,"+font+")"),"Offline font missing");
            String[] js={"book.js","art.js","app.js"};
            int count=0;
            Matcher m=Pattern.compile("<script nonce=\"([a-f0-9]+)\">\\n(.*?)\\n</script>",Pattern.DOTALL).matcher(html);
            while(m.find()){
                check(nonce.equals(m.group(1)),"Script blocked by nonce policy");
                check(m.start()>html.indexOf("id=\"page\""),"Scripts must follow the page");
                check(m.group(2).equals(new String(assets.read(js[count++]),StandardCharsets.UTF_8)),"Wrong script or execution order");
            }
            check(count==3,"Incomplete app bundle");
            check(!OfflinePage.render(assets).contains(nonce),"Same script nonce reused");
            Files.writeString(Path.of(args[1],"offline.html"),html);
            Files.writeString(Path.of(args[1],"ready.js"),OfflinePage.READY_CHECK);
            System.out.println("Packaged offline document, no request interceptor, script order, font and policy verified.");
        }
    }
}
