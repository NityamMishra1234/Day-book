package dev.daybook.pocket;

import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.AtomicFile;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.Arrays;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import org.json.JSONArray;
import org.json.JSONObject;

/** Single-process, authenticated local storage. Fail closed on an unreadable ledger. */
final class Vault {
    private static final String ALIAS="dev.daybook.pocket.storage.v1";
    private static SecretKey cached;
    static final int MAX=16*1024*1024;
    private Vault(){}
    private static SecretKey key() throws Exception {
        if(cached!=null)return cached;
        KeyStore ks=KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if(ks.containsAlias(ALIAS))cached=(SecretKey)ks.getKey(ALIAS,null);
        else{
            KeyGenerator gen=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
            gen.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
                .setKeySize(256).setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
            cached=gen.generateKey();
        }
        return cached;
    }
    private static AtomicFile file(Context c,String name){return new AtomicFile(new File(c.getNoBackupFilesDir(),name+".bin"));}
    static synchronized String read(Context c,String name,String empty)throws Exception{
        AtomicFile f=file(c,name);
        if(!f.getBaseFile().exists()&&!new File(f.getBaseFile().getPath()+".bak").exists())return empty;
        byte[] all=f.readFully();
        if(all.length<29||all[0]!=1)throw new IOException("Unknown data version");
        Cipher a=Cipher.getInstance("AES/GCM/NoPadding");
        a.init(Cipher.DECRYPT_MODE,key(),new GCMParameterSpec(128,Arrays.copyOfRange(all,1,13)));
        a.updateAAD(name.getBytes(StandardCharsets.UTF_8));
        return new String(a.doFinal(all,13,all.length-13),StandardCharsets.UTF_8);
    }
    static synchronized void write(Context c,String name,String text)throws Exception {
        byte[] bytes=text.getBytes(StandardCharsets.UTF_8);
        if(bytes.length>MAX)throw new IOException("Size limit");
        Cipher a=Cipher.getInstance("AES/GCM/NoPadding");
        a.init(Cipher.ENCRYPT_MODE,key());
        a.updateAAD(name.getBytes(StandardCharsets.UTF_8));
        byte[] iv=a.getIV(),body=a.doFinal(bytes);
        if(iv.length!=12)throw new IOException("IV format");
        AtomicFile f=file(c,name);
        FileOutputStream out=f.startWrite();
        try{
            out.write(1);out.write(iv);out.write(body);
            out.getFD().sync();
            f.finishWrite(out);
        }catch(Exception ex){f.failWrite(out);throw ex;}
    }
    static synchronized void enqueue(Context c,JSONObject e)throws Exception{
        JSONArray q=new JSONArray(read(c,"queue","[]"));
        for(int i=0;i<q.length();i++)if(e.getString("key").equals(q.getJSONObject(i).optString("key")))return;
        q.put(e);
        write(c,"queue",q.toString());
    }
    static synchronized void acknowledge(Context c,String json)throws Exception{
        JSONArray keys=new JSONArray(json),q=new JSONArray(read(c,"queue","[]"));
        java.util.HashSet<String> done=new java.util.HashSet<>();
        for(int i=0;i<keys.length();i++)done.add(keys.getString(i));
        for(int i=q.length()-1;i>=0;i--)if(done.contains(q.getJSONObject(i).optString("key")))q.remove(i);
        write(c,"queue",q.toString());
    }
    static String mode(Context c){
        return c.getSharedPreferences("preferences",Context.MODE_PRIVATE).getString("capture","off");
    }
    static boolean setMode(Context c,String mode){
        return ("off".equals(mode)||"auto".equals(mode)||"review".equals(mode))&&
          c.getSharedPreferences("preferences",Context.MODE_PRIVATE).edit().putString("capture",mode).commit();
    }
}
