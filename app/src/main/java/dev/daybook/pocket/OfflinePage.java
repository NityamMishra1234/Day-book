package dev.daybook.pocket;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.UUID;

/** Produces a single offline document solely from the app's signed resources. */
final class OfflinePage {
    // A private base origin, never navigated to or requested over the network.
    static final String ORIGIN="https://daybook.invalid/";
    static final String READY_CHECK="!!(window.Daybook && typeof window.Daybook.resume==='function' && document.getElementById('page') && document.getElementById('page').firstElementChild)";
    interface Assets {byte[] read(String name)throws IOException;}
    private OfflinePage(){}
    private static String text(Assets assets,String name)throws IOException{
        return new String(assets.read(name),StandardCharsets.UTF_8);
    }
    private static String substitute(String html,String target,String replacement)throws IOException{
        if(!html.contains(target))throw new IOException("Missing offline resource marker");
        return html.replace(target,replacement);
    }
    static String render(Assets assets)throws IOException{
        String nonce=UUID.randomUUID().toString().replace("-","");
        String html=text(assets,"index.html");
        html=substitute(html,"script-src 'self'","script-src 'nonce-"+nonce+"'");
        html=substitute(html,"font-src 'self'","font-src data:");
        String font=Base64.getEncoder().encodeToString(assets.read("Inter.woff2"));
        String style=substitute(text(assets,"app.css"),"url(Inter.woff2)","url(data:font/woff2;base64,"+font+")");
        html=substitute(html,"<link href=\"app.css\" rel=\"stylesheet\">","<style>"+style+"</style>");
        StringBuilder scripts=new StringBuilder();
        for(String file:new String[]{"book.js","art.js","app.js"}){
            html=substitute(html,"<script src=\""+file+"\" defer></script>","");
            scripts.append("<script nonce=\"").append(nonce).append("\">\n")
                   .append(text(assets,file)).append("\n</script>\n");
        }
        return substitute(html,"</body>",scripts+"</body>");
    }
}
